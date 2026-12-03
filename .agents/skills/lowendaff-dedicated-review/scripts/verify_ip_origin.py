#!/usr/bin/env python3
"""Verify Native IP vs Broadcast IP for LowEndAFF reviews via RIPEstat & RIR allocation records.

Core 3-Factor Rule (Never trust automated `Reg == Geo` or child WHOIS `country:`):
  1. Authoritative Top-Level RIR Allocation Country (`Reg`):
     Read from official RIR `delegated-*-extended-latest` stats via RIPEstat
     `rir-stats-country` (and parent `ALLOCATED` block), NEVER from child
     `ASSIGNED` / `SUB-ALLOCATED` / `LEGACY` customer-edited `country:` fields
     (e.g. IPXO / LIR leased sub-prefixes).
  2. Physical Datacenter Country (`DC`):
     The actual country where the server hardware / VM host physically resides.
  3. Multi-Source GeoIP Consensus (`Geo`):
     Commercial GeoIP database votes (`MaxMind`, `IPInfo`, `DB-IP`, `IP2Location`, etc.).

Verdict Matrix:
  - `Reg == DC` (and GeoIP aligns with `DC`) -> `原生 IP（{DC}）` / `Native IP ({DC})`
    * If `Reg == DC` but GeoIP majority drifts to `X != DC`, still RIR-native to `DC`
      but flag `反向定位漂移` and disclose streaming/GeoIP drift in prose.
  - `Reg != DC` -> ALWAYS `广播 IP（注册地 {Reg}，定位 {DC}）` /
    `Broadcast IP (registered {Reg}, GeoIP {DC})`
    * Even when GeoIP has NOT updated yet (`Reg == Geo != DC`, e.g. a `GB` block
      announced in `DE` or `IQ` while GeoIP still votes `GB`), it is STILL a
      Broadcast IP (`GB -> DE` / `GB -> IQ`), NEVER a "`GB` Native IP"!
"""

from __future__ import annotations

import argparse
import ipaddress
import json
import pathlib
import re
import subprocess
import sys
import time
import urllib.parse
import urllib.request
from typing import Any

USER_AGENT = 'lowendaff-ip-origin-verifier/1.0'

RIR_MAP = {
    'arin': 'ARIN',
    'ripe': 'RIPE',
    'ripencc': 'RIPE',
    'ripe ncc': 'RIPE',
    'apnic': 'APNIC',
    'lacnic': 'LACNIC',
    'afrinic': 'AFRINIC',
}


def mask_ip_display(addr: str, show_raw: bool = False) -> str:
    raw = addr.replace('\\*', '*').strip()
    if show_raw or '*' in raw:
        return raw
    ip_part, sep, prefix_len = raw.partition('/')
    try:
        ip_obj = ipaddress.ip_address(ip_part)
    except ValueError:
        return raw
    if isinstance(ip_obj, ipaddress.IPv4Address):
        octets = ip_obj.exploded.split('.')
        masked = f'{octets[0]}.{octets[1]}.*.*'
    else:
        hextets = ip_obj.exploded.split(':')
        h0 = hextets[0].lstrip('0') or '0'
        h1 = hextets[1].lstrip('0') or '0'
        masked = f'{h0}:{h1}:*'
    return f'{masked}/{prefix_len}' if sep else masked


def ripestat_get(endpoint: str, resource: str, retries: int = 3) -> dict[str, Any]:
    q = urllib.parse.quote(resource, safe='/:')
    url = f'https://stat.ripe.net/data/{endpoint}/data.json?resource={q}'
    last_err: Exception | None = None
    for attempt in range(retries):
        try:
            req = urllib.request.Request(url, headers={'User-Agent': USER_AGENT})
            with urllib.request.urlopen(req, timeout=15) as resp:
                payload = json.loads(resp.read().decode('utf-8'))
            return payload.get('data', {})
        except Exception as err:
            last_err = err
            if attempt + 1 < retries:
                time.sleep(1.0 * (attempt + 1))
    raise RuntimeError(f'RIPEstat {endpoint} failed for {resource}: {last_err}')


def covering_cidr_from_masked(
    addr: str,
) -> ipaddress.IPv4Network | ipaddress.IPv6Network | None:
    clean = addr.replace('\\*', '*').strip()
    if '*' not in clean:
        try:
            if '/' in clean:
                return ipaddress.ip_network(clean, strict=False)
            ip_obj = ipaddress.ip_address(clean)
            return ipaddress.ip_network(
                f'{ip_obj}/32' if ip_obj.version == 4 else f'{ip_obj}/128',
                strict=False,
            )
        except ValueError:
            return None

    if '.' in clean:
        parts = clean.split('.')
        fixed = [p for p in parts if p != '*' and p.isdigit()]
        if not fixed:
            return None
        padded = fixed + ['0'] * (4 - len(fixed))
        plen = len(fixed) * 8
        return ipaddress.ip_network(f'{".".join(padded)}/{plen}', strict=False)

    if ':' in clean:
        head = clean.split('*')[0].rstrip(':')
        hextets = [h for h in head.split(':') if h]
        if not hextets:
            return None
        plen = len(hextets) * 16
        return ipaddress.ip_network(f'{":".join(hextets)}::/{plen}', strict=False)

    return None


def net_from_org_hint(
    org_hint: str | None,
    covering: ipaddress.IPv4Network | ipaddress.IPv6Network,
) -> str | None:
    if not org_hint:
        return None
    m = re.match(r'^NET-(\d+-\d+-\d+-\d+)-(\d+)$', org_hint.strip(), re.I)
    if m and covering.version == 4:
        dotted = m.group(1).replace('-', '.')
        try:
            net = ipaddress.ip_network(f'{dotted}/{m.group(2)}', strict=False)
            if net.subnet_of(covering) or covering.subnet_of(net):
                return str(net)
        except ValueError:
            pass
    return None


def whois_netname_candidates(
    org_hint: str,
    covering: ipaddress.IPv4Network | ipaddress.IPv6Network,
) -> list[str]:
    if not org_hint or org_hint in ('—', '未知'):
        return []
    found: list[str] = []
    for server in ('whois.apnic.net', 'whois.ripe.net'):
        try:
            out = subprocess.check_output(
                ['whois', '-h', server, org_hint],
                text=True,
                timeout=10,
                stderr=subprocess.DEVNULL,
            )
        except Exception:
            continue
        for line in out.splitlines():
            m = re.match(r'^(?:inetnum|inet6num):\s*(.+)$', line.strip(), re.I)
            if not m:
                continue
            val = m.group(1).strip()
            nets: list[ipaddress.IPv4Network | ipaddress.IPv6Network] = []
            if '-' in val and '.' in val:
                left, right = [x.strip() for x in val.split('-', 1)]
                try:
                    nets = list(
                        ipaddress.summarize_address_range(
                            ipaddress.IPv4Address(left),
                            ipaddress.IPv4Address(right),
                        )
                    )
                except ValueError:
                    nets = []
            else:
                try:
                    nets = [ipaddress.ip_network(val, strict=False)]
                except ValueError:
                    nets = []
            for net in nets:
                if net.version == covering.version and (
                    net.subnet_of(covering) or covering.subnet_of(net)
                ):
                    s = str(net)
                    if s not in found:
                        found.append(s)
    return found


def resolve_query_resources(
    addr: str,
    origin_asns: list[str],
    org_hint: str | None = None,
) -> tuple[list[str], str]:
    clean = addr.replace('\\*', '*').strip()
    if '*' not in clean:
        return [clean], 'exact'

    covering = covering_cidr_from_masked(clean)
    if covering is None:
        return [clean], 'unparsed'

    # Hint embedded in netname like NET-155-117-2-0-23
    direct_net = net_from_org_hint(org_hint, covering)
    if direct_net:
        return [direct_net], 'netname-cidr'

    # Fast path: check if the entire covering block (/16 or /32) belongs to 1 country in RIR stats
    try:
        rsc = ripestat_get('rir-stats-country', str(covering))
        locs = {
            str(x.get('location', '')).strip().upper()
            for x in rsc.get('located_resources', [])
            if x.get('location')
        }
        if len(locs) == 1:
            return [str(covering)], 'covering-prefix-unanimous'
    except Exception:
        pass

    # Narrow down via origin ASN announced prefixes
    matched_prefixes: list[str] = []
    for raw_asn in origin_asns:
        asn_num = raw_asn.upper().removeprefix('AS').strip()
        if not asn_num.isdigit():
            continue
        try:
            ann = ripestat_get('announced-prefixes', f'AS{asn_num}')
        except Exception:
            continue
        for item in ann.get('prefixes', []):
            pfx = item.get('prefix', '')
            try:
                net = ipaddress.ip_network(pfx, strict=False)
            except ValueError:
                continue
            if net.version == covering.version and (
                net.subnet_of(covering) or covering.subnet_of(net)
            ):
                if pfx not in matched_prefixes:
                    matched_prefixes.append(pfx)

    if matched_prefixes:
        return matched_prefixes, 'asn-announced-prefix'

    if org_hint:
        whois_pfxs = whois_netname_candidates(org_hint, covering)
        if whois_pfxs:
            return whois_pfxs, 'whois-netname'

    return [str(covering)], 'covering-prefix'


def extract_whois_summary(whois_data: dict[str, Any]) -> dict[str, Any]:
    authorities = [
        RIR_MAP.get(a.lower(), a.upper())
        for a in whois_data.get('authorities', [])
        if isinstance(a, str)
    ]
    rir = authorities[0] if authorities else None

    def summarize_group(groups: list[list[dict[str, Any]]]) -> list[dict[str, str]]:
        out: list[dict[str, str]] = []
        for rec in groups:
            kv: dict[str, str] = {}
            for item in rec:
                k = item.get('key', '')
                v = str(item.get('value', '')).strip()
                if k and v and k not in kv:
                    kv[k] = v
            norm_keys = {k.lower(): v for k, v in kv.items()}
            if any(
                k in norm_keys
                for k in ('inetnum', 'inet6num', 'netrange', 'netname', 'country')
            ):
                entry: dict[str, str] = {}
                for target in (
                    'inetnum',
                    'inet6num',
                    'netrange',
                    'netname',
                    'country',
                    'status',
                    'org',
                    'geofeed',
                ):
                    if target in norm_keys:
                        entry[target] = norm_keys[target]
                out.append(entry)
        return out

    return {
        'rir': rir,
        'records': summarize_group(whois_data.get('records', [])),
        'less_specifics': summarize_group(whois_data.get('less_specifics', [])),
    }


def verify_single_target(
    label: str,
    addr: str,
    dc_country: str,
    asns: list[str] | None = None,
    org_hint: str | None = None,
    geo_votes_str: str | None = None,
    geo_majority: str | None = None,
    current_rir: str | None = None,
    current_reg: str | None = None,
    current_verdict: str | None = None,
    show_raw: bool = False,
) -> dict[str, Any]:
    dc = dc_country.strip().upper()
    asn_list = [a for a in (asns or []) if a]
    resources, resolution_mode = resolve_query_resources(addr, asn_list, org_hint)

    located_countries: list[str] = []
    located_blocks: list[str] = []
    whois_info: dict[str, Any] = {'rir': None, 'records': [], 'less_specifics': []}

    for idx, res in enumerate(resources):
        rsc = ripestat_get('rir-stats-country', res)
        for loc in rsc.get('located_resources', []):
            cc = str(loc.get('location', '')).strip().upper()
            blk = str(loc.get('resource', '')).strip()
            if cc and cc not in located_countries:
                located_countries.append(cc)
            if blk and f'{blk}->{cc}' not in located_blocks:
                located_blocks.append(f'{blk}->{cc}')
        if idx == 0:
            w = ripestat_get('whois', res)
            whois_info = extract_whois_summary(w)
            if not whois_info['rir']:
                ah = ripestat_get('allocation-history', res)
                for rir_key in ah.get('results', {}):
                    mapped = RIR_MAP.get(rir_key.lower())
                    if mapped:
                        whois_info['rir'] = mapped

    warnings: list[str] = []
    if len(located_countries) != 1:
        return {
            'label': label,
            'masked_address': mask_ip_display(addr, show_raw=show_raw),
            'status': 'AMBIGUOUS',
            'resolution_mode': resolution_mode,
            'queried_resources': [mask_ip_display(r, show_raw=show_raw) for r in resources],
            'candidate_countries': located_countries,
            'located_blocks': located_blocks,
            'warnings': [
                '脱敏前缀覆盖多个不同国家的顶层分配块且未能通过宣告 ASN / org 唯一收敛，请传入未脱敏 IP 或具体 CIDR（--ip）复核。'
            ],
        }

    top_reg = located_countries[0]
    rir = whois_info['rir'] or current_rir or '未知'

    child_countries = {
        r['country'].upper()
        for r in whois_info['records']
        if r.get('country') and len(r['country']) == 2
    }
    if child_countries and child_countries != {top_reg}:
        warnings.append(
            f'子段 WHOIS 自填国家为 {sorted(child_countries)}（如 IPXO / LIR 子分配），但 RIR 顶层分配记录为 {top_reg}；必须以顶层分配国 {top_reg} 为准。'
        )

    is_native = top_reg == dc
    if is_native:
        expected_verdict_zh = f'原生 IP（{dc}）'
        expected_verdict_en = f'Native IP ({dc})'
        if geo_majority and geo_majority.upper() != dc:
            warnings.append(
                f'RIR 顶层注册国与机房同为 {dc}，但 GeoIP 主流投票漂移至 {geo_majority.upper()}（反向定位漂移），正文须如实说明解锁与定位偏差。'
            )
    else:
        expected_verdict_zh = f'广播 IP（注册地 {top_reg}，定位 {dc}）'
        expected_verdict_en = f'Broadcast IP (registered {top_reg}, GeoIP {dc})'
        if geo_majority and geo_majority.upper() == top_reg:
            warnings.append(
                f'GeoIP 滞后陷阱：GeoIP 仍投注册国 {top_reg}（Reg == Geo == {top_reg}），但机器实际位于 {dc}，严禁误判为 {top_reg} 原生 IP！'
            )

    geo_display = geo_votes_str or f'{dc}（待结合实测 GeoIP 投票）'
    expected_reg_geo_row = f'{top_reg} / {geo_display}'

    mismatches: list[str] = []
    if current_rir and current_rir not in ('—', '未知') and whois_info['rir']:
        if current_rir.upper() != whois_info['rir'].upper():
            mismatches.append(f'RIR 不一致：当前={current_rir!r}，权威={whois_info["rir"]!r}')
    if current_reg:
        if current_reg.upper() != top_reg:
            mismatches.append(f'注册国不一致：当前={current_reg!r}，权威顶层分配记录={top_reg!r}')
    if current_verdict:
        if current_verdict.strip() != expected_verdict_zh:
            mismatches.append(
                f'原生/广播判定不一致：当前={current_verdict!r}，应为={expected_verdict_zh!r}'
            )

    return {
        'label': label,
        'masked_address': mask_ip_display(addr, show_raw=show_raw),
        'status': 'MISMATCH' if mismatches else 'OK',
        'resolution_mode': resolution_mode,
        'located_blocks': located_blocks,
        'rir': rir,
        'top_registered_country': top_reg,
        'dc_country': dc,
        'is_native': is_native,
        'expected_reg_geo_row': expected_reg_geo_row,
        'expected_verdict_zh': expected_verdict_zh,
        'expected_verdict_en': expected_verdict_en,
        'whois_records': whois_info['records'],
        'whois_less_specifics': whois_info['less_specifics'],
        'warnings': warnings,
        'mismatches': mismatches,
    }


def format_report_origin(orig: Any) -> str:
    if orig is None or orig == 'Unknown':
        return '未知'
    if isinstance(orig, dict):
        if 'Native' in orig and isinstance(orig['Native'], dict):
            return f"原生 IP（{orig['Native'].get('country', '')}）"
        if 'Broadcast' in orig and isinstance(orig['Broadcast'], dict):
            b = orig['Broadcast']
            return f"广播 IP（注册地 {b.get('registered', '')}，定位 {b.get('located', '')}）"
    return str(orig)


def load_targets_from_report(
    report_path: pathlib.Path,
    meta_path: pathlib.Path | None,
    dc_override: str | None,
) -> tuple[str, list[str], list[str], list[dict[str, Any]]]:
    report = json.loads(report_path.read_text(encoding='utf-8'))
    meta = (
        json.loads(meta_path.read_text(encoding='utf-8'))
        if meta_path and meta_path.exists()
        else {}
    )
    dc = (dc_override or meta.get('country') or '').strip().upper()
    if not dc:
        raise SystemExit(
            '错误：未指定机房国家代码，请通过 --meta editorial.json（含 country）或 --dc-country <ISO2> 提供。'
        )

    zh_tags = [str(t) for t in meta.get('tags', [])]
    en_tags = [str(t) for t in (meta.get('en') or {}).get('tags', [])]

    completed: dict[str, Any] = {}
    for run in report.get('runs', []):
        if run.get('status') == 'completed' and run.get('output') is not None:
            completed[run['id']] = run['output']

    bgp_out = completed.get('network.bgp') or {}
    ipq_out = completed.get('ip.quality') or {}
    targets: list[dict[str, Any]] = []

    for fam_key, fam_label in (('ipv4', 'IPv4'), ('ipv6', 'IPv6')):
        ipq = ipq_out.get(fam_key)
        if not isinstance(ipq, dict) or not ipq.get('address'):
            continue
        asns: list[str] = []
        if ipq.get('asn') is not None:
            asns.append(f"AS{ipq['asn']}")
        bgp_fam = bgp_out.get(fam_key)
        if isinstance(bgp_fam, dict):
            raw_bgp_asn = bgp_fam.get('origin_asn') or bgp_fam.get('asn')
            if raw_bgp_asn is not None:
                bgp_asn = f'AS{raw_bgp_asn}'
                if bgp_asn not in asns:
                    asns.append(bgp_asn)

        geo_obs = [
            g
            for g in (ipq.get('geolocation') or [])
            if isinstance(g, dict) and not g.get('issue') and g.get('country')
        ]
        if geo_obs:
            counts: dict[str, int] = {}
            for g in geo_obs:
                cc = str(g['country']).strip().upper()
                counts[cc] = counts.get(cc, 0) + 1
            sorted_counts = sorted(counts.items(), key=lambda x: -x[1])
            votes_str = '、'.join(
                f'{cc}（{cnt}/{len(geo_obs)}）' for cc, cnt in sorted_counts
            )
            geo_majority = sorted_counts[0][0]
        else:
            votes = ipq.get('geo_votes') or []
            geo_total = ipq.get('geo_total')
            votes_str = '、'.join(
                f"{v['country']}（{v['count']}/{geo_total}）"
                for v in votes
                if 'country' in v
            ) or ipq.get('geo_country')
            geo_majority = votes[0]['country'] if votes else ipq.get('geo_country')

        has_legacy_origin = 'origin' in ipq
        targets.append(
            {
                'label': fam_label,
                'addr': str(ipq['address']),
                'asns': asns,
                'org_hint': ipq.get('org'),
                'geo_votes_str': votes_str,
                'geo_majority': geo_majority,
                'current_rir': ipq.get('rir'),
                'current_reg': ipq.get('registered_country'),
                'current_verdict': format_report_origin(ipq.get('origin'))
                if has_legacy_origin
                else None,
            }
        )
    return dc, zh_tags, en_tags, targets


def load_targets_from_mdx(
    mdx_path: pathlib.Path,
    dc_override: str | None,
) -> tuple[str, list[str], list[str], list[dict[str, Any]]]:
    text = mdx_path.read_text(encoding='utf-8')
    fm_match = re.match(r'^---\n(.*?)\n---\n', text, re.S)
    fm = fm_match.group(1) if fm_match else ''

    c_match = re.search(r"^country:\s*['\"]?([A-Z]{2})['\"]?", fm, re.M)
    dc = (dc_override or (c_match.group(1) if c_match else '')).strip().upper()
    if not dc:
        raise SystemExit(f'错误：无法从 {mdx_path} 提取 country 字段，请传入 --dc-country <ISO2>。')

    zh_tags: list[str] = []
    inline_tags = re.search(r'^tags:\s*\[([^\]]*)\]', fm, re.M)
    if inline_tags:
        zh_tags = [
            t.strip().strip("'\"")
            for t in inline_tags.group(1).split(',')
            if t.strip().strip("'\"")
        ]
    en_tags = re.findall(r'^\s*-\s*(Native IP)\s*$', fm, re.M)

    ip_sec_match = re.search(r'## IP 质量检测\b.*?(?=\n## |\Z)', text, re.S)
    if not ip_sec_match:
        raise SystemExit(f'错误：{mdx_path} 未找到 `## IP 质量检测` 章节。')
    ip_sec = ip_sec_match.group(0)

    # Also extract origin ASN from route table hop 1 if needed (never upstream transit ASNs)
    hop1_asns = list(
        dict.fromkeys(
            re.findall(r'^\|\s*1\s*\|[^|]+\|\s*(AS\d+)\s*\|', text, re.M)
        )
    )

    targets: list[dict[str, Any]] = []
    for sub in re.finditer(
        r'### (IPv4|IPv6) 基础属性与归属\b.*?(?=\n### |\Z)', ip_sec, re.S
    ):
        fam_label = sub.group(1)
        block = sub.group(0)

        def cell(row_name: str) -> str | None:
            m = re.search(rf'\|\s*{re.escape(row_name)}\s*\|\s*([^|\n]+?)\s*\|', block)
            return m.group(1).strip() if m else None

        addr = cell('检测地址（脱敏）')
        if not addr:
            continue
        asn_val = cell('路由宣告 ASN')
        asns = [a for a in ([asn_val] if asn_val and asn_val != '—' else []) + hop1_asns if a]
        asns = list(dict.fromkeys(asns))
        org_val = cell('RIR 网段登记标识（org）')
        rir_val = cell('区域互联网注册机构（RIR）')
        reg_geo = cell('注册国家 / GeoIP 投票') or ''
        cur_reg, _, votes_part = reg_geo.partition('/')
        cur_reg = cur_reg.strip()
        votes_part = votes_part.strip()
        vote_m = re.match(r'^([A-Z]{2})', votes_part)
        geo_maj = vote_m.group(1) if vote_m else None
        verdict_val = cell('原生 / 广播判定')

        targets.append(
            {
                'label': fam_label,
                'addr': addr,
                'asns': asns,
                'org_hint': org_val,
                'geo_votes_str': votes_part or None,
                'geo_majority': geo_maj,
                'current_rir': rir_val,
                'current_reg': cur_reg if cur_reg != '—' else None,
                'current_verdict': verdict_val,
            }
        )
    return dc, zh_tags, en_tags, targets


def main() -> int:
    parser = argparse.ArgumentParser(
        description='Verify Native IP vs Broadcast IP via authoritative RIPEstat RIR allocation records.'
    )
    parser.add_argument('--report', type=pathlib.Path, help='Path to lowendaff-bench report.json')
    parser.add_argument('--meta', type=pathlib.Path, help='Path to editorial.json')
    parser.add_argument('--mdx', type=pathlib.Path, help='Path to review .mdx file')
    parser.add_argument('--ip', action='append', default=[], help='IP, CIDR, or masked prefix')
    parser.add_argument('--asn', action='append', default=[], help='Optional origin ASN hint')
    parser.add_argument('--org', help='Optional RIR netname/org hint')
    parser.add_argument('--dc-country', help='Physical datacenter 2-letter ISO country code')
    parser.add_argument(
        '--check',
        action='store_true',
        help='Exit non-zero on any RIR/origin mismatch or invalid Native IP tag',
    )
    parser.add_argument('--json', action='store_true', help='Output JSON result')
    parser.add_argument('--show-raw', action='store_true', help='Do not mask raw IP addresses')
    args = parser.parse_args()

    zh_tags: list[str] = []
    en_tags: list[str] = []

    if args.mdx:
        dc, zh_tags, en_tags, raw_targets = load_targets_from_mdx(args.mdx, args.dc_country)
    elif args.report:
        dc, zh_tags, en_tags, raw_targets = load_targets_from_report(
            args.report, args.meta, args.dc_country
        )
    elif args.ip:
        if not args.dc_country:
            raise SystemExit('错误：使用 --ip 时必须同时提供 --dc-country <ISO2>。')
        dc = args.dc_country.strip().upper()
        raw_targets = [
            {
                'label': f'Target #{i + 1}',
                'addr': ip_str,
                'asns': args.asn,
                'org_hint': args.org,
                'geo_votes_str': None,
                'geo_majority': None,
                'current_rir': None,
                'current_reg': None,
                'current_verdict': None,
            }
            for i, ip_str in enumerate(args.ip)
        ]
    else:
        parser.print_help()
        return 2

    results = [
        verify_single_target(
            label=t['label'],
            addr=t['addr'],
            dc_country=dc,
            asns=t['asns'],
            org_hint=t['org_hint'],
            geo_votes_str=t['geo_votes_str'],
            geo_majority=t['geo_majority'],
            current_rir=t['current_rir'],
            current_reg=t['current_reg'],
            current_verdict=t['current_verdict'],
            show_raw=args.show_raw,
        )
        for t in raw_targets
    ]

    tag_warnings: list[str] = []
    tag_errors: list[str] = []
    any_native = any(r.get('is_native') is True for r in results)
    any_broadcast = any(r.get('is_native') is False for r in results)
    has_native_tag = (
        '原生IP' in zh_tags or '原生 IP' in zh_tags or 'Native IP' in en_tags
    )

    if not any_native and has_native_tag:
        tag_errors.append(
            '全部协议栈均为广播 IP（无任何一栈为原生 IP），严禁保留 `原生IP` / `Native IP` 标签！'
        )
    elif any_native and any_broadcast and has_native_tag:
        tag_warnings.append(
            '双栈混合（一栈原生 IP + 一栈广播 IP）：若保留 `原生IP` / `Native IP` 标签，必须在摘要与正文中明确写清哪一栈原生、哪一栈广播，严禁笼统写成“双栈原生 IP”。'
        )

    summary = {
        'dc_country': dc,
        'results': results,
        'tag_warnings': tag_warnings,
        'tag_errors': tag_errors,
        'all_passed': all(r['status'] in ('OK', 'AMBIGUOUS') for r in results)
        and not any(r['status'] == 'MISMATCH' for r in results)
        and not tag_errors,
    }

    if args.json:
        print(json.dumps(summary, ensure_ascii=False, indent=2))
    else:
        print(f'=== LowEndAFF 原生 / 广播 IP 权威核验（物理机房国家：{dc}）===')
        for r in results:
            print(f"\n[{r['label']}] {r['masked_address']} -> 状态：{r['status']}")
            if r['status'] == 'AMBIGUOUS':
                print(f"  候选顶层国家：{r['candidate_countries']} ({r['located_blocks']})")
                for w in r['warnings']:
                    print(f'  ! {w}')
                continue
            print(
                f"  RIPEstat 顶层分配记录：{', '.join(r['located_blocks'])}（解析方式：{r['resolution_mode']}）"
            )
            print('  权威表格字段建议：')
            print(f"    | 区域互联网注册机构（RIR） | {r['rir']} |")
            print(f"    | 注册国家 / GeoIP 投票     | {r['expected_reg_geo_row']} |")
            print(f"    | 原生 / 广播判定           | {r['expected_verdict_zh']} |")
            print(f"  英文自动映射预览：{r['expected_verdict_en']}")
            for w in r['warnings']:
                print(f'  [注意] {w}')
            for m in r['mismatches']:
                print(f'  [需修正] {m}')
        for tw in tag_warnings:
            print(f'\n[标签提示] {tw}')
        for te in tag_errors:
            print(f'\n[标签错误] {te}')

    if args.check and not summary['all_passed']:
        return 1
    return 0


if __name__ == '__main__':
    sys.exit(main())
