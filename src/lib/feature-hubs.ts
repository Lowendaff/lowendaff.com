import type { CollectionEntry } from 'astro:content';
import { localePath, vendorDisplayName, type Locale } from './i18n.ts';
import type { Review, ReviewBlock, ReviewSection } from './review-model.ts';
import {
  formatLeasedLineAccessLabel,
  formatLeasedLineAccessShort,
  formatLeasedLineDirection,
  formatLeasedLineKind,
  formatLeasedLineRestrictionsShort,
  formatLeasedLineRouteWithKind,
  type LeasedLineAccessMode,
  type LeasedLineKind,
} from './leased-line.ts';
import { vendorHubSlug } from './topic-hubs.ts';
import {
  buildVendorHubSummary,
  type CarrierRouteSummary,
  type UnlockCell,
} from './vendor-hub-summary.ts';

export interface FeatureHubNavLink {
  key:
    | 'residential-ip'
    | 'native-ip'
    | 'premium-network'
    | 'storage-vps'
    | 'port-25-vps'
    | 'bgp-vps'
    | 'leased-line-vps';
  href: string;
  shortLabel: string;
  title: string;
  icon: string;
}

export function getFeatureHubLinks(locale: Locale = 'zh'): FeatureHubNavLink[] {
  const isEn = locale === 'en';
  return [
    {
      key: 'residential-ip',
      href: localePath('/residential-ip-vps/', locale),
      shortLabel: isEn ? 'Residential IP VPS' : '家宽 IP VPS',
      title: isEn ? 'Residential IP VPS' : '家宽 IP VPS 实测对比',
      icon: 'home-4-line',
    },
    {
      key: 'native-ip',
      href: localePath('/native-ip-vps/', locale),
      shortLabel: isEn ? 'Native IP VPS' : '原生 IP VPS',
      title: isEn ? 'Verified Native IP VPS' : '原生 IP VPS 实测对比',
      icon: 'shield-line',
    },
    {
      key: 'premium-network',
      href: localePath('/premium-network-vps/', locale),
      shortLabel: isEn ? 'Premium Network VPS' : '精品网回程 VPS',
      title: isEn ? 'Premium Network VPS' : '精品网回程 VPS 实测对比',
      icon: 'route-line',
    },
    {
      key: 'storage-vps',
      href: localePath('/storage-vps/', locale),
      shortLabel: isEn ? 'Storage VPS' : '存储型 / 大盘 VPS',
      title: isEn
        ? 'Storage & High-Capacity VPS'
        : '存储型与大盘鸡 VPS 实测对比',
      icon: 'storage-line',
    },
    {
      key: 'port-25-vps',
      href: localePath('/port-25-vps/', locale),
      shortLabel: isEn ? 'Port 25 Open VPS' : '开放 25 端口 VPS',
      title: isEn ? 'Port 25 Open VPS' : '开放 25 端口与邮局 VPS 实测对比',
      icon: 'mail-send-line',
    },
    {
      key: 'bgp-vps',
      href: localePath('/bgp-vps/', locale),
      shortLabel: 'BGP Session VPS',
      title: isEn ? 'BGP Session VPS' : 'BGP Session VPS 实测对比',
      icon: 'chart-network-line',
    },
    {
      key: 'leased-line-vps',
      href: localePath('/leased-line-vps/', locale),
      shortLabel: isEn ? 'Leased-Line VPS' : '专线 VPS',
      title: isEn ? 'Leased-Line VPS' : '专线 VPS 实测对比',
      icon: 'transfer-3-line',
    },
  ];
}

function findSection(
  review: Review | undefined,
  title: string,
): ReviewSection | undefined {
  return review?.sections.find((s) => s.title === title);
}

function tableBlocks(section: ReviewSection | undefined): ReviewBlock[] {
  return (section?.blocks ?? []).filter(
    (b) => b.type === 'table' && Array.isArray(b.rows),
  );
}

function keyValueMap(table: ReviewBlock | undefined): Record<string, string> {
  const map: Record<string, string> = {};
  if (!table || (table.headers?.length ?? 0) < 2) return map;
  for (const row of table.rows ?? []) {
    const k = row[0]?.trim();
    const v = row[1]?.trim();
    if (k && v) map[k] = v;
  }
  return map;
}

function medianNumber(values: number[]): number | undefined {
  if (!values.length) return undefined;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 1
    ? sorted[mid]
    : (sorted[mid - 1] + sorted[mid]) / 2;
}

function latestDate(posts: CollectionEntry<'posts'>[]): string {
  return (
    posts
      .map(({ data }) => data.updatedAt ?? data.publishedAt)
      .sort()
      .at(-1) ?? ''
  );
}

function formatScoreShort(
  raw: string | undefined,
  isEn: boolean,
): { text: string; numeric?: number } {
  if (!raw) return { text: '—' };
  const m = raw.match(/(\d+)\s*\/\s*100/);
  if (m) {
    return { text: `${m[1]}/100`, numeric: Number(m[1]) };
  }
  if (/超时|timeout/i.test(raw)) {
    return { text: isEn ? 'Timeout' : '超时' };
  }
  return { text: '—' };
}

function formatGeoVoteLabel(raw: string | undefined, isEn: boolean): string {
  const cleaned = (raw ?? '').trim();
  if (!cleaned) return '';
  return isEn
    ? `GeoIP ${cleaned.replace(/（/g, ' (').replace(/）/g, ')')}`
    : `注册/定位 ${cleaned}`;
}

export interface NativeIpRow {
  id: string;
  href: string;
  vendor: string;
  vendorHref: string;
  country: string;
  city: string;
  seriesLabel?: string;
  testedDate: string;
  priceLabel: string;
  hasExplicitPrice: boolean;
  rirLabel: string;
  asnAndOrgLabel: string;
  geoVoteLabel: string;
  v4Native: boolean;
  v6Native: boolean;
  stackProvenanceLabel: string;
  datacenterClear: boolean;
  proxyAndVpnClear: boolean;
  riskScoresLabel: string;
  flagsSummaryLabel: string;
  port25Label: string;
  netflix: UnlockCell;
  disney: UnlockCell;
  chatgpt?: UnlockCell;
  scamalyticsNumeric: number;
}

export interface NativeIpHubData {
  path: string;
  title: string;
  seoTitle: string;
  heading: string;
  description: string;
  lead: string;
  lastmod: string;
  totalNativeCount: number;
  cleanNativeRows: NativeIpRow[];
  datacenterNativeRows: NativeIpRow[];
  v6OnlyNativeRows: NativeIpRow[];
  items: { name: string; path: string }[];
}

export function postQualifiesForNativeIpHub(
  post: CollectionEntry<'posts'>,
): boolean {
  if (post.data.draft || post.data.kind !== 'review') return false;
  if (post.data.reviewType !== 'vps') return false;
  const ipTables = tableBlocks(findSection(post.data.review, 'IP 质量检测'));
  const v4Map = keyValueMap(ipTables[0]);
  if (v4Map['原生 / 广播判定']?.startsWith('原生')) return true;
  const v6Table = ipTables.find(
    (t, idx) =>
      idx > 0 &&
      t.rows?.some(
        (r) =>
          r[0] === '原生 / 广播判定' &&
          (t.headings?.[0] ?? '').includes('IPv6'),
      ),
  );
  const v6Map = keyValueMap(v6Table);
  return Boolean(v6Map['原生 / 广播判定']?.startsWith('原生'));
}

function extractIpComparisonRow(
  post: CollectionEntry<'posts'>,
  locale: Locale,
  requireNative: boolean,
): NativeIpRow | null {
  const isEn = locale === 'en';
  const baseSummary = buildVendorHubSummary(post.data.vendor, [post], locale);
  const baseRow = baseSummary.rows[0];
  if (!baseRow) return null;

  const ipTables = tableBlocks(findSection(post.data.review, 'IP 质量检测'));
  const v4Table = ipTables[0];
  if (!v4Table) return null;
  const v4Map = keyValueMap(v4Table);

  const v6Index = ipTables.findIndex(
    (t, idx) =>
      idx > 0 &&
      t.rows?.some(
        (r) =>
          r[0] === '原生 / 广播判定' &&
          (t.headings?.[0] ?? '').includes('IPv6'),
      ),
  );
  const v6Map = v6Index >= 0 ? keyValueMap(ipTables[v6Index]) : {};
  const v4SectionTables = v6Index >= 0 ? ipTables.slice(0, v6Index) : ipTables;

  const securityTable = v4SectionTables.find((t) =>
    t.headers?.includes('评估结果'),
  );
  const securityMap = keyValueMap(securityTable);

  const riskTable = v4SectionTables.find((t) =>
    t.headers?.includes('风险维度'),
  );
  const riskMap: Record<string, string> = {};
  for (const r of riskTable?.rows ?? []) {
    const dim = r[0]?.trim();
    const status = r[2]?.trim();
    if (dim && status) riskMap[dim] = status;
  }

  const smtpTable = v4SectionTables.find((t) =>
    t.headers?.includes('邮件服务商'),
  );
  const smtpTotal = smtpTable?.rows?.length ?? 0;
  const smtpOpen =
    smtpTable?.rows?.filter((r) => (r[1] ?? '').startsWith('可达')).length ?? 0;

  const v4Raw = v4Map['原生 / 广播判定'] ?? '';
  const v6Raw = v6Map['原生 / 广播判定'] ?? '';
  const v4Native = v4Raw.startsWith('原生');
  const v6Native = v6Raw.startsWith('原生');

  if (requireNative && !v4Native && !v6Native) return null;

  const rir = (
    v4Map['区域互联网注册机构（RIR）'] ??
    v6Map['区域互联网注册机构（RIR）'] ??
    ''
  ).trim();
  const asnCode =
    (v4Map['路由宣告 ASN'] ?? '').match(/AS\d+/i)?.[0]?.toUpperCase() ?? '';
  const orgRaw = (v4Map['RIR 网段登记标识（org）'] ?? '').trim();
  const geoVoteLabel = formatGeoVoteLabel(v4Map['注册国家 / GeoIP 投票'], isEn);

  const datacenterClear = riskMap['机房属性（Datacenter）'] === '未命中';
  const proxyClear = riskMap['代理（Proxy）'] === '未命中';
  const vpnClear = riskMap['VPN'] === '未命中';
  const proxyAndVpnClear = proxyClear && vpnClear;

  const scam = formatScoreShort(securityMap['Scamalytics'], isEn);
  const proxy = formatScoreShort(securityMap['ProxyCheck'], isEn);

  const rirCountryMatch = v4Raw.match(/（([A-Z]{2})）/);
  const v6CountryMatch = v6Raw.match(/（([A-Z]{2})）/);
  const broadcastRegMatch = v4Raw.match(/注册地\s*([A-Z]{2})/);
  const rirLabel = v4Native
    ? [
        rir || 'RIR',
        isEn
          ? `Native IPv4 (${rirCountryMatch?.[1] ?? post.data.country})`
          : `IPv4 原生（${rirCountryMatch?.[1] ?? post.data.country}）`,
      ].join(' · ')
    : v6Native
      ? [
          rir || 'RIR',
          isEn
            ? `v4 Reg ${broadcastRegMatch?.[1] ?? '?'} · v6 Native (${v6CountryMatch?.[1] ?? post.data.country})`
            : `v4 注册 ${broadcastRegMatch?.[1] ?? '?'} · v6 原生（${v6CountryMatch?.[1] ?? post.data.country}）`,
        ].join(' · ')
      : [
          rir || 'RIR',
          isEn
            ? `IPv4 Reg ${broadcastRegMatch?.[1] ?? post.data.country}`
            : `IPv4 注册（${broadcastRegMatch?.[1] ?? post.data.country}）`,
        ].join(' · ');

  const stackProvenanceLabel = v4Native
    ? v6Native
      ? isEn
        ? 'Dual-Stack Native'
        : '双栈原生'
      : v6Raw
        ? isEn
          ? 'IPv4 Native · IPv6 Broadcast'
          : 'v4 原生 · v6 广播'
        : isEn
          ? 'IPv4 Native'
          : 'IPv4 原生'
    : v6Native
      ? isEn
        ? 'IPv4 Broadcast · IPv6 Native'
        : 'v4 广播 · v6 原生'
      : isEn
        ? 'Broadcast IP'
        : '广播 IP';

  const flagsSummaryLabel = datacenterClear
    ? proxyAndVpnClear
      ? isEn
        ? 'DC / Proxy / VPN: Clear'
        : '机房 / 代理 / VPN 全未命中'
      : isEn
        ? 'DC: Clear · Proxy/VPN flagged'
        : '机房未命中（代理/VPN 命中）'
    : isEn
      ? 'Datacenter flagged'
      : '商业库标记机房属性';

  const port25Label =
    smtpTotal > 0
      ? smtpOpen > 0
        ? isEn
          ? `Port 25: ${smtpOpen}/${smtpTotal} open`
          : `25 端口 ${smtpOpen}/${smtpTotal} 可达`
        : isEn
          ? `Port 25: blocked (0/${smtpTotal})`
          : `25 端口封禁（0/${smtpTotal}）`
      : isEn
        ? 'Port 25: unmeasured'
        : '25 端口未测';

  const vendorSlug = vendorHubSlug(post.data.vendor);
  return {
    id: baseRow.id,
    href: baseRow.href,
    vendor: vendorDisplayName(post.data.vendor, locale),
    vendorHref: localePath(`/vendors/${vendorSlug}/`, locale),
    country: baseRow.country,
    city: baseRow.city,
    seriesLabel: baseRow.seriesLabel,
    testedDate: baseRow.testedDate,
    priceLabel: baseRow.priceLabel,
    hasExplicitPrice: baseRow.hasExplicitPrice,
    rirLabel,
    asnAndOrgLabel: [asnCode, orgRaw].filter(Boolean).join(' · ') || '—',
    geoVoteLabel,
    v4Native,
    v6Native,
    stackProvenanceLabel,
    datacenterClear,
    proxyAndVpnClear,
    riskScoresLabel: `Scam ${scam.text} · Proxy ${proxy.text}`,
    flagsSummaryLabel,
    port25Label,
    netflix: baseRow.netflix,
    disney: baseRow.disney,
    ...(baseRow.chatgpt ? { chatgpt: baseRow.chatgpt } : {}),
    scamalyticsNumeric: scam.numeric ?? 999,
  };
}

export interface ResidentialIpHubData {
  path: string;
  title: string;
  seoTitle: string;
  heading: string;
  description: string;
  lead: string;
  lastmod: string;
  rows: NativeIpRow[];
  posts: CollectionEntry<'posts'>[];
  items: { name: string; path: string }[];
}

export function postQualifiesForResidentialIpHub(
  post: CollectionEntry<'posts'>,
): boolean {
  return (
    !post.data.draft &&
    post.data.kind === 'review' &&
    post.data.reviewType === 'vps' &&
    post.data.residentialIp === true
  );
}

export function buildResidentialIpHub(
  publishedPosts: CollectionEntry<'posts'>[],
  locale: Locale = 'zh',
): ResidentialIpHubData {
  const isEn = locale === 'en';
  const matchedPosts = publishedPosts.filter(postQualifiesForResidentialIpHub);
  const rows: NativeIpRow[] = [];

  for (const post of matchedPosts) {
    const row = extractIpComparisonRow(post, locale, false);
    if (row) rows.push(row);
  }

  rows.sort(
    (a, b) =>
      Number(b.proxyAndVpnClear) - Number(a.proxyAndVpnClear) ||
      a.scamalyticsNumeric - b.scamalyticsNumeric ||
      b.testedDate.localeCompare(a.testedDate),
  );

  const count = rows.length;
  const path = localePath('/residential-ip-vps/', locale);
  const title = isEn ? 'Residential IP VPS' : '家宽 IP VPS 实测对比';
  const seoTitle = isEn
    ? 'Residential IP VPS Benchmarks (Verified ISP ASN & Unlocks) · LowEndAFF'
    : '家宽 IP VPS 实测对比（Residential IP · 家宽 ISP 自治域 / 原生解锁） · LowEndAFF';
  const heading = isEn
    ? 'Residential IP VPS Benchmarks'
    : '家宽 IP VPS 实测对比（Residential IP）';
  const description = isEn
    ? `Compare ${count} verified Residential IP VPS ${count === 1 ? 'benchmark' : 'benchmarks'} backed by local broadband ISPs: RIR provenance, zero-DC risk scores, port 25 & unlocks.`
    : `收录 ${count} 台经人工核验具备真实家庭宽带 ISP 运营背景的 Residential IP VPS 实测记录，对比家宽自治域、RIR 归属、风控评分、25 端口与流媒体直出解锁。`;
  const lead = isEn
    ? 'Curated hands-on benchmarks of VPS instances backed directly by verified local residential FTTH, cable, or consumer broadband ISP networks—strictly separated from ordinary datacenter Native IP hosts.'
    : '收录经人工核验由真实家庭光纤宽带、有线电视或本地居民接入网 ISP 运营（或共享真实家宽自治域地址池）的 VPS 实测记录，与常规机房原生 IP（Native IP）严格区分。';

  return {
    path,
    title,
    seoTitle,
    heading,
    description,
    lead,
    lastmod: latestDate(matchedPosts.length ? matchedPosts : publishedPosts),
    rows,
    posts: matchedPosts,
    items: rows.map((r) => ({
      name: `${r.vendor} ${r.city}`,
      path: r.href,
    })),
  };
}

export function buildNativeIpHub(
  publishedPosts: CollectionEntry<'posts'>[],
  locale: Locale = 'zh',
): NativeIpHubData {
  const isEn = locale === 'en';
  const vpsPosts = publishedPosts.filter(
    (p) =>
      !p.data.draft && p.data.kind === 'review' && p.data.reviewType === 'vps',
  );

  const cleanNativeRows: NativeIpRow[] = [];
  const datacenterNativeRows: NativeIpRow[] = [];
  const v6OnlyNativeRows: NativeIpRow[] = [];

  for (const post of vpsPosts) {
    const row = extractIpComparisonRow(post, locale, true);
    if (!row) continue;

    if (row.v4Native && row.datacenterClear) {
      cleanNativeRows.push(row);
    } else if (row.v4Native) {
      datacenterNativeRows.push(row);
    } else {
      v6OnlyNativeRows.push(row);
    }
  }

  cleanNativeRows.sort(
    (a, b) =>
      Number(b.proxyAndVpnClear) - Number(a.proxyAndVpnClear) ||
      a.scamalyticsNumeric - b.scamalyticsNumeric ||
      b.testedDate.localeCompare(a.testedDate),
  );
  datacenterNativeRows.sort(
    (a, b) =>
      a.scamalyticsNumeric - b.scamalyticsNumeric ||
      b.testedDate.localeCompare(a.testedDate),
  );
  v6OnlyNativeRows.sort((a, b) => b.testedDate.localeCompare(a.testedDate));

  const totalNativeCount = cleanNativeRows.length + datacenterNativeRows.length;
  const includedIds = new Set(
    [...cleanNativeRows, ...datacenterNativeRows, ...v6OnlyNativeRows].map(
      (r) => r.id,
    ),
  );
  const matchedPosts = vpsPosts.filter((p) =>
    includedIds.has(p.data.recordId ?? p.id),
  );

  const path = localePath('/native-ip-vps/', locale);
  const title = isEn ? 'Verified Native IP VPS' : '原生 IP VPS 实测对比';
  const seoTitle = isEn
    ? 'RIR-Verified Native IP VPS Benchmarks (GeoIP & Unlock) · LowEndAFF'
    : 'RIR 权威核验原生 IP VPS 实测对比（双栈归属 / 流媒体解锁） · LowEndAFF';
  const heading = isEn
    ? 'RIR-Verified Native IP VPS Benchmarks'
    : 'RIR 权威核验原生 IP VPS 实测对比';
  const description = isEn
    ? `Compare ${totalNativeCount} RIR-verified Native IPv4 VPS benchmarks (${cleanNativeRows.length} zero-Datacenter-flag nodes): GeoIP consensus, fraud scores, port 25 & unlocks.`
    : `汇总 ${totalNativeCount} 台经 RIR 顶层分配记录与多源 GeoIP 交叉核验的原生 IPv4 VPS（含 ${cleanNativeRows.length} 台零机房标记节点），对比宣告 ASN、风险评分、25 端口与流媒体直出解锁。`;
  const lead = isEn
    ? `Data-driven comparison of ${totalNativeCount} RIR-verified Native IPv4 VPS nodes (plus ${v6OnlyNativeRows.length} IPv6-native dual-stack nodes) from LowEndAFF hands-on benchmarks, verified across RIR top-level country allocations, physical datacenter locations, and 5-source GeoIP consensus.`
    : `汇总全站实测报告中的 ${totalNativeCount} 台原生 IPv4 VPS（另附 ${v6OnlyNativeRows.length} 台 IPv4 广播、IPv6 原生的双栈机型），统一按「RIR 顶层分配国 × 物理机房国 × 5 源 GeoIP 共识」交叉核验。`;

  return {
    path,
    title,
    seoTitle,
    heading,
    description,
    lead,
    lastmod: latestDate(matchedPosts.length ? matchedPosts : vpsPosts),
    totalNativeCount,
    cleanNativeRows,
    datacenterNativeRows,
    v6OnlyNativeRows,
    items: [...cleanNativeRows, ...datacenterNativeRows].map((r) => ({
      name: `${r.vendor} ${r.city}`,
      path: r.href,
    })),
  };
}

export interface ChinaCarrierLatency {
  carrier: 'ct' | 'cu' | 'cm';
  carrierLabel: string;
  medianMs?: number;
  label: string;
}

export interface ChinaRouteRow {
  id: string;
  href: string;
  vendor: string;
  vendorHref: string;
  country: string;
  city: string;
  seriesLabel?: string;
  testedDate: string;
  priceLabel: string;
  hasExplicitPrice: boolean;
  routes: CarrierRouteSummary[];
  latencies: ChinaCarrierLatency[];
  overallMedianMs: number;
  cpuLabel: string;
  diskIopsLabel: string;
  ipKindLabel: string;
  netflix: UnlockCell;
  premiumCount: number;
  directOrBetterCount: number;
}

export interface ChinaRoutesHubData {
  path: string;
  title: string;
  seoTitle: string;
  heading: string;
  description: string;
  lead: string;
  lastmod: string;
  totalCount: number;
  triCarrierRows: ChinaRouteRow[];
  dualCarrierRows: ChinaRouteRow[];
  singleCarrierRows: ChinaRouteRow[];
  premiumRows: ChinaRouteRow[];
  items: { name: string; path: string }[];
}

function extractChinaCarrierLatencies(
  post: CollectionEntry<'posts'>,
  locale: Locale,
): { latencies: ChinaCarrierLatency[]; overallMedianMs: number } {
  const isEn = locale === 'en';
  const tcpTables = tableBlocks(findSection(post.data.review, 'TCP 延迟测试'));
  const cnStandardTable = tcpTables.find((t) =>
    (t.headings ?? []).some(
      (h) => h.includes('IPv4') && h.includes('中国大陆常规节点'),
    ),
  );

  const byCarrier: Record<'ct' | 'cu' | 'cm', number[]> = {
    ct: [],
    cu: [],
    cm: [],
  };

  if (cnStandardTable) {
    const medianIdx =
      cnStandardTable.headers?.findIndex((h) => h.includes('中位')) ?? 3;
    for (const row of cnStandardTable.rows ?? []) {
      const node = row[0] ?? '';
      const cell = row[medianIdx] ?? '';
      const numMatch = cell.match(/(\d+(?:\.\d+)?)/);
      if (!numMatch) continue;
      const val = Number(numMatch[1]);
      if (!Number.isFinite(val) || val <= 0) continue;
      if (node.includes('电信')) byCarrier.ct.push(val);
      else if (node.includes('联通')) byCarrier.cu.push(val);
      else if (node.includes('移动')) byCarrier.cm.push(val);
    }
  }

  if (!byCarrier.ct.length && !byCarrier.cu.length && !byCarrier.cm.length) {
    const traceTables = tableBlocks(findSection(post.data.review, '路由追踪'));
    for (const t of traceTables) {
      const targetHeading = (t.headings ?? []).join(' ');
      if (targetHeading.includes('IPv6')) continue;
      if (!/北京|上海|广州/.test(targetHeading)) continue;
      if (/CN2|9929|CMIN2/i.test(targetHeading)) continue;
      let lastRtt: number | undefined;
      for (const r of t.rows ?? []) {
        const val = parseFloat(r[5] ?? '');
        if (Number.isFinite(val) && val > 0) lastRtt = val;
      }
      if (lastRtt === undefined) continue;
      if (targetHeading.includes('电信')) byCarrier.ct.push(lastRtt);
      else if (targetHeading.includes('联通')) byCarrier.cu.push(lastRtt);
      else if (targetHeading.includes('移动')) byCarrier.cm.push(lastRtt);
    }
  }

  const carriers: { key: 'ct' | 'cu' | 'cm'; zh: string; en: string }[] = [
    { key: 'ct', zh: '电信', en: 'CT' },
    { key: 'cu', zh: '联通', en: 'CU' },
    { key: 'cm', zh: '移动', en: 'CM' },
  ];

  const allMedians: number[] = [];
  const latencies: ChinaCarrierLatency[] = carriers.map(({ key, zh, en }) => {
    const med = medianNumber(byCarrier[key]);
    if (med !== undefined) allMedians.push(med);
    return {
      carrier: key,
      carrierLabel: isEn ? en : zh,
      medianMs: med !== undefined ? Math.round(med) : undefined,
      label: med !== undefined ? `${Math.round(med)} ms` : '—',
    };
  });

  const overall = medianNumber(allMedians);
  return {
    latencies,
    overallMedianMs: overall !== undefined ? Math.round(overall) : 999,
  };
}

export function postQualifiesForChinaRoutesHub(
  post: CollectionEntry<'posts'>,
): boolean {
  if (post.data.draft || post.data.kind !== 'review') return false;
  if (post.data.reviewType !== 'vps') return false;
  const summary = buildVendorHubSummary(post.data.vendor, [post], 'zh');
  const row = summary.rows[0];
  if (!row) return false;
  return row.routes.some((r) => r.tier === 'premium');
}

export function buildChinaRoutesHub(
  publishedPosts: CollectionEntry<'posts'>[],
  locale: Locale = 'zh',
): ChinaRoutesHubData {
  const isEn = locale === 'en';
  const vpsPosts = publishedPosts.filter(
    (p) =>
      !p.data.draft && p.data.kind === 'review' && p.data.reviewType === 'vps',
  );

  const triCarrierRows: ChinaRouteRow[] = [];
  const dualCarrierRows: ChinaRouteRow[] = [];
  const singleCarrierRows: ChinaRouteRow[] = [];

  for (const post of vpsPosts) {
    const baseSummary = buildVendorHubSummary(post.data.vendor, [post], locale);
    const baseRow = baseSummary.rows[0];
    if (!baseRow) continue;

    const premiumCount = baseRow.routes.filter(
      (r) => r.tier === 'premium',
    ).length;
    if (premiumCount === 0) continue;

    const directOrBetterCount = baseRow.routes.filter(
      (r) => r.tier === 'premium' || r.tier === 'mixed' || r.tier === 'direct',
    ).length;

    const { latencies, overallMedianMs } = extractChinaCarrierLatencies(
      post,
      locale,
    );
    const vendorSlug = vendorHubSlug(post.data.vendor);

    const row: ChinaRouteRow = {
      id: baseRow.id,
      href: baseRow.href,
      vendor: vendorDisplayName(post.data.vendor, locale),
      vendorHref: localePath(`/vendors/${vendorSlug}/`, locale),
      country: baseRow.country,
      city: baseRow.city,
      seriesLabel: baseRow.seriesLabel,
      testedDate: baseRow.testedDate,
      priceLabel: baseRow.priceLabel,
      hasExplicitPrice: baseRow.hasExplicitPrice,
      routes: baseRow.routes,
      latencies,
      overallMedianMs,
      cpuLabel: baseRow.cpuLabel,
      diskIopsLabel: baseRow.diskIopsLabel,
      ipKindLabel: baseRow.ipKindLabel,
      netflix: baseRow.netflix,
      premiumCount,
      directOrBetterCount,
    };

    if (premiumCount === 3) {
      triCarrierRows.push(row);
    } else if (premiumCount === 2) {
      dualCarrierRows.push(row);
    } else {
      singleCarrierRows.push(row);
    }
  }

  const byLatencyAndDate = (a: ChinaRouteRow, b: ChinaRouteRow) =>
    a.overallMedianMs - b.overallMedianMs ||
    b.directOrBetterCount - a.directOrBetterCount ||
    b.testedDate.localeCompare(a.testedDate);

  triCarrierRows.sort(byLatencyAndDate);
  dualCarrierRows.sort(byLatencyAndDate);
  singleCarrierRows.sort(byLatencyAndDate);

  const premiumRows = [...triCarrierRows, ...dualCarrierRows];
  const allRows = [...triCarrierRows, ...dualCarrierRows, ...singleCarrierRows];
  const totalCount = allRows.length;
  const includedIds = new Set(allRows.map((r) => r.id));
  const matchedPosts = vpsPosts.filter((p) =>
    includedIds.has(p.data.recordId ?? p.id),
  );

  const path = localePath('/premium-network-vps/', locale);
  const title = isEn ? 'Premium Network VPS' : '精品网回程 VPS 实测对比';
  const seoTitle = isEn
    ? 'Premium Network VPS Benchmarks (CN2 GIA, AS9929 & CMIN2) · LowEndAFF'
    : '精品网回程 VPS 实测对比（Premium Network · CN2 GIA / AS9929 / CMIN2） · LowEndAFF';
  const heading = isEn
    ? 'Premium Network VPS Benchmarks'
    : '精品网回程 VPS 实测对比（Premium Network）';
  const description = isEn
    ? `Compare ${totalCount} China-optimized Premium Network VPS benchmarks (CN2 GIA, AS9929 & CMIN2 return routes): ${triCarrierRows.length} tri-carrier, ${dualCarrierRows.length} dual & ${singleCarrierRows.length} single-carrier.`
    : `严格收录对大陆普通网络（163 / 169 / CMNET）回程走 CN2 GIA、AS9929 或 CMIN2 的 ${totalCount} 台精品网 VPS 实测：含 ${triCarrierRows.length} 台三网精品、${dualCarrierRows.length} 台双网精品与 ${singleCarrierRows.length} 台单网精品。`;
  const lead = isEn
    ? `Hands-on comparison of ${totalCount} offshore VPS benchmarks verified to route standard Mainland China carrier traffic (Telecom 163, Unicom 169, Mobile CMNET) over CN2, AS9929, or CMIN2—grouped into tri-carrier (${triCarrierRows.length}), dual-carrier (${dualCarrierRows.length}), and single-carrier (${singleCarrierRows.length}) premium tiers.`
    : `仅收录对大陆普通网络（电信 163、联通 169、移动 CMNET）实测回程走 CN2、AS9929 或 CMIN2 的 ${totalCount} 台境外 VPS，按三网精品（${triCarrierRows.length} 台）、双网精品（${dualCarrierRows.length} 台）与单网精品（${singleCarrierRows.length} 台）分级对比。`;

  return {
    path,
    title,
    seoTitle,
    heading,
    description,
    lead,
    lastmod: latestDate(matchedPosts.length ? matchedPosts : vpsPosts),
    totalCount,
    triCarrierRows,
    dualCarrierRows,
    singleCarrierRows,
    premiumRows,
    items: allRows.map((r) => ({
      name: `${r.vendor} ${r.city}`,
      path: r.href,
    })),
  };
}

export interface StorageVpsRow {
  id: string;
  href: string;
  vendor: string;
  vendorHref: string;
  country: string;
  city: string;
  seriesLabel?: string;
  testedDate: string;
  priceLabel: string;
  hasExplicitPrice: boolean;
  totalMeasuredGb: number;
  maxPlanStorageGb: number;
  measuredDiskLabel: string;
  planTierPill?: string;
  filesystemLabel?: string;
  diskIopsLabel: string;
  seq1mLabel: string;
  seq1mReadBytes: number;
  trafficLabel: string;
  isUnmetered: boolean;
  archBadgeLabel: string;
  isMultiTbTier: boolean;
}

export interface StorageVpsHubData {
  path: string;
  title: string;
  seoTitle: string;
  heading: string;
  description: string;
  lead: string;
  lastmod: string;
  rows: StorageVpsRow[];
  posts: CollectionEntry<'posts'>[];
  items: { name: string; path: string }[];
}

const STORAGE_TAG_RE = /大盘|存储|storage/i;

function formatCapacityCompact(gb: number): string {
  if (gb >= 1000) {
    const tb = gb / 1000;
    const rounded =
      tb >= 10 ? tb.toFixed(0) : tb.toFixed(2).replace(/\.?0+$/, '');
    return `${rounded} TB`;
  }
  const rounded = gb >= 100 ? gb.toFixed(0) : gb.toFixed(1).replace(/\.0$/, '');
  return `${rounded} GB`;
}

function parsePlanDiskCell(rawCell: string): {
  gb: number;
  hasHddOrDual: boolean;
  hasDailyExpand: boolean;
} {
  const cleaned = rawCell.trim();
  const hasDailyExpand =
    /\+\s*\d+(?:\.\d+)?\s*(?:TB|TiB|T|GB|GiB|G)\s*[/／]\s*(?:天|日|d|day)/i.test(
      cleaned,
    );
  const withoutDaily = cleaned.replace(
    /\(\s*\+\s*\d+(?:\.\d+)?\s*(?:TB|TiB|T|GB|GiB|G)\s*[/／]\s*(?:天|日|d|day)[^)]*\)/gi,
    '',
  );
  const tokenRe = /(\d+(?:\.\d+)?)\s*(TiB|TB|T|GiB|GB|G)\b/gi;
  const parts: number[] = [];
  for (const m of withoutDaily.matchAll(tokenRe)) {
    const val = Number(m[1]);
    if (!Number.isFinite(val) || val <= 0) continue;
    const unit = m[2].toUpperCase();
    if (unit === 'TIB') parts.push(val * 1024);
    else if (unit === 'TB' || unit === 'T') parts.push(val * 1000);
    else if (unit === 'GIB') parts.push(val * 1.073741824);
    else parts.push(val);
  }
  const isPlusDual = /\d\s*(?:NVMe|SSD|G|GB|GiB)?\s*\+\s*\d/i.test(
    withoutDaily,
  );
  const gb = isPlusDual
    ? parts.reduce((acc, n) => acc + n, 0)
    : parts.length
      ? Math.max(...parts)
      : 0;
  const hasHddOrDual = /\bHDD\b|Ceph/i.test(cleaned) || isPlusDual;
  return { gb, hasHddOrDual, hasDailyExpand };
}

function inspectStorageSignals(post: CollectionEntry<'posts'>): {
  hasExplicitTag: boolean;
  activeDisks: { dev: string; gb: number; fs: string }[];
  totalMeasuredGb: number;
  maxPlanStorageGb: number;
  hasHddOrDual: boolean;
  hasDailyExpand: boolean;
  planTrafficSamples: string[];
} {
  const allTags = [...(post.data.tags ?? []), ...(post.data.en?.tags ?? [])];
  const hasExplicitTag = allTags.some((tag) => STORAGE_TAG_RE.test(tag));

  const diskSec = findSection(post.data.review, '磁盘性能测试');
  const devTbl = tableBlocks(diskSec).find((t) =>
    t.headers?.some((h) => h.includes('容量')),
  );
  const capIdx = devTbl?.headers?.findIndex((h) => h.includes('容量')) ?? -1;
  const fsIdx = devTbl?.headers?.findIndex((h) => h.includes('文件系统')) ?? -1;

  const activeDisks: { dev: string; gb: number; fs: string }[] = [];
  for (const r of devTbl?.rows ?? []) {
    const dev = (r[0] ?? '').trim();
    const rawCap = capIdx >= 0 ? (r[capIdx] ?? '').trim() : '';
    const capMatch = rawCap.match(/(\d+(?:\.\d+)?)\s*(GiB|GB|TiB|TB)?/i);
    if (!capMatch) continue;
    let gb = Number(capMatch[1]);
    if (!Number.isFinite(gb)) continue;
    const unit = (capMatch[2] ?? 'GB').toUpperCase();
    if (unit === 'TIB') gb *= 1099.51;
    else if (unit === 'TB') gb *= 1000;
    else if (unit === 'GIB') gb *= 1.073741824;
    if (gb < 0.5) continue;
    const rawFs = fsIdx >= 0 ? (r[fsIdx] ?? '').trim() : '';
    const fsToken =
      rawFs.match(/\b(ext4|xfs|btrfs|zfs|f2fs)\b/i)?.[1]?.toLowerCase() ?? '';
    activeDisks.push({ dev, gb, fs: fsToken });
  }

  const totalMeasuredGb = activeDisks.reduce((sum, d) => sum + d.gb, 0);

  const buySec = findSection(post.data.review, '买');
  let maxPlanStorageGb = 0;
  let hasHddOrDual = activeDisks.length >= 2 && totalMeasuredGb >= 500;
  let hasDailyExpand = false;
  const planTrafficSamples: string[] = [];

  for (const t of tableBlocks(buySec)) {
    const headers = t.headers ?? [];
    const diskIdx = headers.findIndex((h) =>
      /硬盘|磁盘|存储|storage|disk/i.test(h),
    );
    const trafficIdx = headers.findIndex((h) =>
      /流量|带宽|traffic|bandwidth/i.test(h),
    );
    for (const r of t.rows ?? []) {
      if (diskIdx >= 0 && r[diskIdx]) {
        const parsed = parsePlanDiskCell(r[diskIdx]);
        if (parsed.gb > maxPlanStorageGb) maxPlanStorageGb = parsed.gb;
        if (parsed.hasHddOrDual) hasHddOrDual = true;
        if (parsed.hasDailyExpand) hasDailyExpand = true;
      }
      if (trafficIdx >= 0 && r[trafficIdx]) {
        const tr = r[trafficIdx].trim();
        if (tr && !planTrafficSamples.includes(tr)) planTrafficSamples.push(tr);
      }
    }
  }

  return {
    hasExplicitTag,
    activeDisks,
    totalMeasuredGb,
    maxPlanStorageGb,
    hasHddOrDual,
    hasDailyExpand,
    planTrafficSamples,
  };
}

function formatBytesPerSec(bytesPerSec: number): string {
  if (!Number.isFinite(bytesPerSec) || bytesPerSec <= 0) return '—';
  if (bytesPerSec >= 1e9) {
    return `${(bytesPerSec / 1e9).toFixed(2)} GB/s`;
  }
  return `${Math.round(bytesPerSec / 1e6)} MB/s`;
}

function parseFio1mCell(
  raw: string | undefined,
  isEn: boolean,
): { label: string; bytesPerSec: number } {
  const cleaned = (raw ?? '').trim();
  if (!cleaned) return { label: '—', bytesPerSec: 0 };
  if (/超时|timeout/i.test(cleaned)) {
    return { label: isEn ? 'Timeout' : '超时', bytesPerSec: 0 };
  }
  const numMatch = cleaned.match(/^(\d+(?:\.\d+)?)/);
  if (!numMatch) return { label: '—', bytesPerSec: 0 };
  const kib = Number(numMatch[1]);
  if (!Number.isFinite(kib) || kib <= 0) return { label: '—', bytesPerSec: 0 };
  const bytesPerSec = kib * 1024;
  return { label: formatBytesPerSec(bytesPerSec), bytesPerSec };
}

function formatTrafficSummary(
  samples: string[],
  tags: string[],
  isEn: boolean,
): { label: string; isUnmetered: boolean } {
  const joined = [...samples, ...tags].join(' ');
  const isUnmetered = /不限流量|不限\s*@|unmetered|unlimited/i.test(joined);
  if (!samples.length) {
    if (isUnmetered) {
      return {
        label: isEn ? 'Unmetered traffic' : '不限流量',
        isUnmetered: true,
      };
    }
    return {
      label: isEn ? 'See plan table' : '见套餐表',
      isUnmetered: false,
    };
  }
  const localizeSample = (s: string): string => {
    if (!isEn) return s;
    return s
      .replace(/不限流量/g, 'Unmetered')
      .replace(/^不限\s*@/g, 'Unmetered @')
      .replace(/（双向）/g, ' (bi-dir)')
      .replace(/（超量\s*([^）]+)）/g, ' (throttled $1)')
      .replace(/或/g, 'or')
      .replace(/实测约/g, 'Measured ~');
  };
  const first = localizeSample(samples[0]);
  const last =
    samples.length > 1
      ? localizeSample(samples[samples.length - 1])
      : undefined;
  if (last && last !== first && first.length + last.length <= 34) {
    return { label: `${first} – ${last}`, isUnmetered };
  }
  return { label: first, isUnmetered };
}

export function postQualifiesForStorageVpsHub(
  post: CollectionEntry<'posts'>,
): boolean {
  return (
    !post.data.draft &&
    post.data.kind === 'review' &&
    post.data.reviewType === 'vps' &&
    post.data.storageVps === true
  );
}

export function buildStorageVpsHub(
  publishedPosts: CollectionEntry<'posts'>[],
  locale: Locale = 'zh',
): StorageVpsHubData {
  const isEn = locale === 'en';
  const matchedPosts = publishedPosts.filter(postQualifiesForStorageVpsHub);
  const rows: StorageVpsRow[] = [];

  for (const post of matchedPosts) {
    const sig = inspectStorageSignals(post);
    const baseSummary = buildVendorHubSummary(post.data.vendor, [post], locale);
    const baseRow = baseSummary.rows[0];
    if (!baseRow) continue;

    const isMultiTbTier =
      sig.hasExplicitTag ||
      sig.totalMeasuredGb >= 500 ||
      sig.maxPlanStorageGb >= 1000;

    const measuredDiskLabel =
      sig.activeDisks.length >= 2
        ? isEn
          ? `Measured ${sig.activeDisks.map((d) => formatCapacityCompact(d.gb)).join(' + ')}`
          : `实测 ${sig.activeDisks.map((d) => formatCapacityCompact(d.gb)).join(' + ')}`
        : sig.totalMeasuredGb > 0
          ? isEn
            ? `Measured ${formatCapacityCompact(sig.totalMeasuredGb)}`
            : `实测 ${formatCapacityCompact(sig.totalMeasuredGb)}`
          : isEn
            ? 'Measured disk omitted'
            : '实测盘未上报';

    const planTierPill =
      sig.maxPlanStorageGb >= 200
        ? isEn
          ? `Plans up to ${formatCapacityCompact(sig.maxPlanStorageGb)}`
          : `同系最高 ${formatCapacityCompact(sig.maxPlanStorageGb)}`
        : undefined;

    const archBadgeLabel = sig.hasDailyExpand
      ? isEn
        ? 'Dual-Disk · Auto-Expanding'
        : '双盘分离 · 按天扩容'
      : sig.hasHddOrDual
        ? isEn
          ? 'HDD / Hybrid Storage'
          : 'HDD / 混合大盘线'
        : isEn
          ? 'NVMe / SSD Flash'
          : 'NVMe / SSD 闪存';

    const fsList = [
      ...new Set(sig.activeDisks.map((d) => d.fs).filter(Boolean)),
    ];
    const filesystemLabel = fsList.length ? fsList.join(' + ') : undefined;

    const diskSec = findSection(post.data.review, '磁盘性能测试');
    const fioTbl = tableBlocks(diskSec).find((t) =>
      t.headers?.includes('块大小'),
    );
    const row1m = fioTbl?.rows?.find(
      (r) => r[0]?.trim().toLowerCase() === '1m',
    );
    const r1m = parseFio1mCell(row1m?.[1], isEn);
    const w1m = parseFio1mCell(row1m?.[3], isEn);
    const seq1mLabel =
      r1m.bytesPerSec > 0 && w1m.bytesPerSec > 0
        ? isEn
          ? `1M Seq ${r1m.label} / ${w1m.label}`
          : `1M 顺序 ${r1m.label} / ${w1m.label}`
        : r1m.label !== '—'
          ? isEn
            ? `1M Seq ${r1m.label}`
            : `1M 顺序 ${r1m.label}`
          : isEn
            ? '1M Seq unmeasured'
            : '1M 顺序未测';

    const traffic = formatTrafficSummary(
      sig.planTrafficSamples,
      post.data.tags ?? [],
      isEn,
    );
    const vendorSlug = vendorHubSlug(post.data.vendor);

    rows.push({
      id: baseRow.id,
      href: baseRow.href,
      vendor: vendorDisplayName(post.data.vendor, locale),
      vendorHref: localePath(`/vendors/${vendorSlug}/`, locale),
      country: baseRow.country,
      city: baseRow.city,
      seriesLabel: baseRow.seriesLabel,
      testedDate: baseRow.testedDate,
      priceLabel: baseRow.priceLabel,
      hasExplicitPrice: baseRow.hasExplicitPrice,
      totalMeasuredGb: sig.totalMeasuredGb,
      maxPlanStorageGb: sig.maxPlanStorageGb,
      measuredDiskLabel,
      planTierPill,
      filesystemLabel,
      diskIopsLabel: baseRow.diskIopsLabel,
      seq1mLabel,
      seq1mReadBytes: r1m.bytesPerSec,
      trafficLabel: traffic.label,
      isUnmetered: traffic.isUnmetered,
      archBadgeLabel,
      isMultiTbTier,
    });
  }

  rows.sort(
    (a, b) =>
      b.totalMeasuredGb - a.totalMeasuredGb ||
      b.maxPlanStorageGb - a.maxPlanStorageGb ||
      b.testedDate.localeCompare(a.testedDate),
  );

  const count = rows.length;
  const path = localePath('/storage-vps/', locale);
  const title = isEn ? 'Storage VPS' : '存储型与大盘鸡 VPS 实测对比';
  const seoTitle = isEn
    ? 'Storage VPS Benchmarks (Multi-TB Backup & Disk I/O) · LowEndAFF'
    : '存储型与大盘鸡 VPS 实测对比（TB 级冷备 / 双盘架构 / 磁盘读写） · LowEndAFF';
  const heading = isEn
    ? 'Storage VPS Benchmarks'
    : '存储型与大盘鸡 VPS 实测对比';
  const description = isEn
    ? `Compare ${count} dedicated Storage VPS ${count === 1 ? 'benchmark' : 'benchmarks'}: measured TB disk layout, fio 4K random IOPS, 1M sequential speed & traffic rules.`
    : `收录 ${count} 台实际交付并测试大容量数据盘的存储型 / 大盘鸡 VPS 实测记录，对比磁盘结构、fio 4K IOPS、1M 顺序读写与流量带宽规则。`;
  const lead = isEn
    ? 'Hands-on benchmarks of dedicated Storage VPS instances delivered with multi-TB HDD/Ceph volumes—excluding ordinary small-disk KVM instances that merely list larger tiers in their pricing table.'
    : '仅收录本机实际挂载并测试大容量存储盘的专项大盘鸡 / 存储型 VPS 实测记录，对比双盘或单盘结构、fio 读写速度与流量带宽选项；仅在套餐表中附列大容量档位但实测样机为常规小盘的机型不计入本表。';

  return {
    path,
    title,
    seoTitle,
    heading,
    description,
    lead,
    lastmod: latestDate(matchedPosts.length ? matchedPosts : publishedPosts),
    rows,
    posts: matchedPosts,
    items: rows.map((r) => ({
      name: `${r.vendor} ${r.city}`,
      path: r.href,
    })),
  };
}

export interface Port25MailProviderChip {
  name: string;
  shortName: string;
  state: 'open' | 'rejected' | 'blocked';
  tooltip: string;
}

export interface Port25VpsRow {
  id: string;
  href: string;
  vendor: string;
  vendorHref: string;
  country: string;
  city: string;
  seriesLabel?: string;
  testedDate: string;
  priceLabel: string;
  hasExplicitPrice: boolean;
  v4OpenCount: number;
  v4TotalCount: number;
  v4Port25Label: string;
  v4BlockedNote?: string;
  v6OpenCount: number;
  v6TestedCount: number;
  v6Port25Pill: string;
  providers: Port25MailProviderChip[];
  dnsblListed: number;
  dnsblQueried: number;
  dnsblLabel: string;
  dnsblClean: boolean;
  riskScoresLabel: string;
  scamalyticsNumeric: number;
  rirLabel: string;
  asnAndOrgLabel: string;
  stackProvenanceLabel: string;
  v4Native: boolean;
  v6Native: boolean;
}

export interface Port25BlockedNode {
  id: string;
  href: string;
  vendor: string;
  country: string;
  city: string;
  v6OpenNote?: string;
}

export interface Port25VpsHubData {
  path: string;
  title: string;
  seoTitle: string;
  heading: string;
  description: string;
  lead: string;
  lastmod: string;
  totalOpenCount: number;
  cleanFullRows: Port25VpsRow[];
  caveatOpenRows: Port25VpsRow[];
  blockedNodes: Port25BlockedNode[];
  items: { name: string; path: string }[];
}

const MAIL_PROVIDER_SHORT_NAMES: Record<string, string> = {
  'Proton Mail': 'Proton',
  'QQ Mail': 'QQ',
  '163 Mail': '163',
};

function localizeMailStatusShort(raw: string, isEn: boolean): string {
  const cleaned = raw.trim();
  if (!isEn) return cleaned;
  const deliverableMatch = cleaned.match(/^可达(?:[（(]([^）)]+)[）)])?/);
  if (deliverableMatch) {
    return deliverableMatch[1]
      ? `Reachable (${deliverableMatch[1]})`
      : 'Reachable';
  }
  const rejectedMatch = cleaned.match(/^远端拒绝(?:[（(]([^）)]+)[）)])?/);
  if (rejectedMatch) {
    return rejectedMatch[1]
      ? `Remote rejected (${rejectedMatch[1]})`
      : 'Remote rejected';
  }
  const unexpMatch = cleaned.match(/^响应异常(?:[（(]([^）)]+)[）)])?/);
  if (unexpMatch) {
    const code = unexpMatch[1]?.replace(/[^\x20-\x7E]+/g, '').trim();
    return code ? `Unexpected response (${code})` : 'Unexpected response';
  }
  if (/25\s*端口封锁|封锁|封禁|超时/.test(cleaned)) {
    return 'Port 25 blocked';
  }
  if (/无可用地址|未配置/.test(cleaned)) {
    return 'No MX address';
  }
  return cleaned.replace(/[^\x20-\x7E]+/g, '').trim() || 'Unmeasured';
}

function inspectPort25Signals(post: CollectionEntry<'posts'>): {
  v4OpenCount: number;
  v4TotalCount: number;
  v4BlockedProviders: string[];
  v4MailEntries: { name: string; status: string }[];
  v6MailByName: Map<string, string>;
  v6OpenCount: number;
  v6TestedCount: number;
  dnsblListed: number;
  dnsblQueried: number;
  dnsblDetail: string;
} {
  const ipSec = findSection(post.data.review, 'IP 质量检测');
  const blocks = ipSec?.blocks ?? [];
  const v6StartIdx = blocks.findIndex(
    (b, idx) =>
      idx > 0 &&
      ((b.type === 'heading' && (b.text ?? '').includes('IPv6')) ||
        (b.type === 'table' &&
          (b.headings ?? []).some((h) => h.includes('IPv6')))),
  );
  const v4Blocks = v6StartIdx >= 0 ? blocks.slice(0, v6StartIdx) : blocks;
  const v6Blocks = v6StartIdx >= 0 ? blocks.slice(v6StartIdx) : [];

  const v4SmtpTbl = v4Blocks.find(
    (b) => b.type === 'table' && b.headers?.includes('邮件服务商'),
  );
  const v4Rows = v4SmtpTbl?.rows ?? [];
  const v4TotalCount = v4Rows.length;
  let v4OpenCount = 0;
  const v4BlockedProviders: string[] = [];
  const v4MailEntries: { name: string; status: string }[] = [];
  for (const r of v4Rows) {
    const provider = (r[0] ?? '').trim();
    const status = (r[1] ?? '').trim();
    if (provider) v4MailEntries.push({ name: provider, status });
    if (status.startsWith('可达')) v4OpenCount++;
    else if (provider) v4BlockedProviders.push(provider);
  }

  let dnsblQueried = 0;
  let dnsblListed = 0;
  let dnsblDetail = '';
  for (const b of v4Blocks) {
    if (b.type !== 'paragraph') continue;
    const html = b.html ?? b.text ?? '';
    const m = html.match(
      /DNSBL\s*黑名单共查询\s*(\d+)\s*家：命中\s*(\d+)\s*家(?:（([^）]+)）)?/,
    );
    if (m) {
      dnsblQueried = Number(m[1]);
      dnsblListed = Number(m[2]);
      dnsblDetail = (m[3] ?? '').trim();
      break;
    }
  }

  const v6SmtpTbl = v6Blocks.find(
    (b) => b.type === 'table' && b.headers?.includes('邮件服务商'),
  );
  let v6OpenCount = 0;
  let v6TestedCount = 0;
  const v6MailByName = new Map<string, string>();
  for (const r of v6SmtpTbl?.rows ?? []) {
    const provider = (r[0] ?? '').trim();
    const status = (r[1] ?? '').trim();
    if (provider && status) v6MailByName.set(provider, status);
    if (!status || /无可用地址|未配置/.test(status)) continue;
    v6TestedCount++;
    if (status.startsWith('可达')) v6OpenCount++;
  }

  return {
    v4OpenCount,
    v4TotalCount,
    v4BlockedProviders,
    v4MailEntries,
    v6MailByName,
    v6OpenCount,
    v6TestedCount,
    dnsblListed,
    dnsblQueried,
    dnsblDetail,
  };
}

export function postQualifiesForPort25VpsHub(
  post: CollectionEntry<'posts'>,
): boolean {
  if (post.data.draft || post.data.kind !== 'review') return false;
  if (post.data.reviewType !== 'vps') return false;
  return inspectPort25Signals(post).v4OpenCount > 0;
}

export function buildPort25VpsHub(
  publishedPosts: CollectionEntry<'posts'>[],
  locale: Locale = 'zh',
): Port25VpsHubData {
  const isEn = locale === 'en';
  const vpsPosts = publishedPosts.filter(
    (p) =>
      !p.data.draft && p.data.kind === 'review' && p.data.reviewType === 'vps',
  );

  const cleanFullRows: Port25VpsRow[] = [];
  const caveatOpenRows: Port25VpsRow[] = [];
  const blockedNodes: Port25BlockedNode[] = [];

  for (const post of vpsPosts) {
    const sig = inspectPort25Signals(post);
    if (sig.v4TotalCount === 0) continue;

    if (sig.v4OpenCount === 0) {
      const baseSummary = buildVendorHubSummary(
        post.data.vendor,
        [post],
        locale,
      );
      const baseRow = baseSummary.rows[0];
      if (baseRow) {
        blockedNodes.push({
          id: baseRow.id,
          href: baseRow.href,
          vendor: vendorDisplayName(post.data.vendor, locale),
          country: baseRow.country,
          city: baseRow.city,
          v6OpenNote:
            sig.v6OpenCount > 0
              ? isEn
                ? `IPv6 ${sig.v6OpenCount}/${sig.v6TestedCount} open`
                : `仅 IPv6 ${sig.v6OpenCount}/${sig.v6TestedCount} 可达`
              : undefined,
        });
      }
      continue;
    }

    const ipRow = extractIpComparisonRow(post, locale, false);
    if (!ipRow) continue;

    const isFullV4 =
      sig.v4OpenCount === sig.v4TotalCount && sig.v4TotalCount >= 8;
    const dnsblClean = sig.dnsblQueried > 0 && sig.dnsblListed === 0;

    const v4Port25Label = isFullV4
      ? isEn
        ? `IPv4 ${sig.v4OpenCount}/${sig.v4TotalCount} Open (SMTP 220)`
        : `IPv4 ${sig.v4OpenCount}/${sig.v4TotalCount} 全通（SMTP 220）`
      : isEn
        ? `IPv4 ${sig.v4OpenCount}/${sig.v4TotalCount} Partial`
        : `IPv4 ${sig.v4OpenCount}/${sig.v4TotalCount} 部分可达`;

    const v4BlockedNote =
      !isFullV4 && sig.v4BlockedProviders.length > 0
        ? isEn
          ? `Blocked: ${sig.v4BlockedProviders.join(', ')}`
          : `不通: ${sig.v4BlockedProviders.join('、')}`
        : undefined;

    const v6Port25Pill =
      sig.v6TestedCount > 0
        ? sig.v6OpenCount > 0
          ? isEn
            ? `IPv6 ${sig.v6OpenCount}/${sig.v6TestedCount} Open`
            : `IPv6 ${sig.v6OpenCount}/${sig.v6TestedCount} 可达`
          : isEn
            ? `IPv6 0/${sig.v6TestedCount} Blocked`
            : `IPv6 0/${sig.v6TestedCount} 封禁`
        : isEn
          ? 'IPv4-Only'
          : '单栈 IPv4';

    const cleanDetail = sig.dnsblDetail.replace(/、/g, ', ');
    const dnsblLabel =
      sig.dnsblQueried > 0
        ? sig.dnsblListed === 0
          ? isEn
            ? `DNSBL 0/${sig.dnsblQueried} Clean`
            : `DNSBL 0/${sig.dnsblQueried} 零命中`
          : isEn
            ? `DNSBL ${sig.dnsblListed}/${sig.dnsblQueried} (${cleanDetail || 'Listed'})`
            : `DNSBL 命中 ${sig.dnsblListed}/${sig.dnsblQueried}（${sig.dnsblDetail || '在列'}）`
        : isEn
          ? 'DNSBL unmeasured'
          : 'DNSBL 未测';

    const providers: Port25MailProviderChip[] = sig.v4MailEntries.map(
      ({ name, status }) => {
        const state: Port25MailProviderChip['state'] = status.startsWith('可达')
          ? 'open'
          : status.startsWith('远端拒绝') || status.startsWith('响应异常')
            ? 'rejected'
            : 'blocked';
        const v4Loc = localizeMailStatusShort(status, isEn);
        const v6Raw = sig.v6MailByName.get(name);
        const hasV6Mx = v6Raw && !/无可用地址|未配置/.test(v6Raw);
        const tooltip = hasV6Mx
          ? isEn
            ? `${name}: IPv4 ${v4Loc} · IPv6 ${localizeMailStatusShort(v6Raw, true)}`
            : `${name}：IPv4 ${v4Loc} · IPv6 ${v6Raw}`
          : isEn
            ? `${name}: IPv4 ${v4Loc}`
            : `${name}：IPv4 ${v4Loc}`;
        return {
          name,
          shortName: MAIL_PROVIDER_SHORT_NAMES[name] ?? name,
          state,
          tooltip,
        };
      },
    );

    const row: Port25VpsRow = {
      id: ipRow.id,
      href: ipRow.href,
      vendor: ipRow.vendor,
      vendorHref: ipRow.vendorHref,
      country: ipRow.country,
      city: ipRow.city,
      seriesLabel: ipRow.seriesLabel,
      testedDate: ipRow.testedDate,
      priceLabel: ipRow.priceLabel,
      hasExplicitPrice: ipRow.hasExplicitPrice,
      v4OpenCount: sig.v4OpenCount,
      v4TotalCount: sig.v4TotalCount,
      v4Port25Label,
      v4BlockedNote,
      v6OpenCount: sig.v6OpenCount,
      v6TestedCount: sig.v6TestedCount,
      v6Port25Pill,
      providers,
      dnsblListed: sig.dnsblListed,
      dnsblQueried: sig.dnsblQueried,
      dnsblLabel,
      dnsblClean,
      riskScoresLabel: ipRow.riskScoresLabel,
      scamalyticsNumeric: ipRow.scamalyticsNumeric,
      rirLabel: ipRow.rirLabel,
      asnAndOrgLabel: ipRow.asnAndOrgLabel,
      stackProvenanceLabel: ipRow.stackProvenanceLabel,
      v4Native: ipRow.v4Native,
      v6Native: ipRow.v6Native,
    };

    if (isFullV4 && dnsblClean) {
      cleanFullRows.push(row);
    } else {
      caveatOpenRows.push(row);
    }
  }

  cleanFullRows.sort(
    (a, b) =>
      Number(b.v6OpenCount > 0) - Number(a.v6OpenCount > 0) ||
      Number(b.v4Native) - Number(a.v4Native) ||
      a.scamalyticsNumeric - b.scamalyticsNumeric ||
      b.testedDate.localeCompare(a.testedDate),
  );
  caveatOpenRows.sort(
    (a, b) =>
      b.v4OpenCount - a.v4OpenCount ||
      a.dnsblListed - b.dnsblListed ||
      a.scamalyticsNumeric - b.scamalyticsNumeric ||
      b.testedDate.localeCompare(a.testedDate),
  );
  blockedNodes.sort((a, b) => a.vendor.localeCompare(b.vendor, 'en'));

  const totalOpenCount = cleanFullRows.length + caveatOpenRows.length;
  const includedIds = new Set(
    [...cleanFullRows, ...caveatOpenRows].map((r) => r.id),
  );
  const matchedPosts = vpsPosts.filter((p) =>
    includedIds.has(p.data.recordId ?? p.id),
  );

  const path = localePath('/port-25-vps/', locale);
  const title = isEn ? 'Port 25 Open VPS' : '开放 25 端口与邮局 VPS 实测对比';
  const seoTitle = isEn
    ? 'Port 25 Open VPS Benchmarks (SMTP 220 & DNSBL Check) · LowEndAFF'
    : '开放 25 端口与邮局 VPS 实测对比（多邮局 SMTP 连通 / DNSBL 黑名单） · LowEndAFF';
  const heading = isEn
    ? 'Port 25 Open & Mail-Capable VPS Benchmarks'
    : '开放 25 端口与自建邮局 VPS 实测对比';
  const description = isEn
    ? `Compare ${totalOpenCount} Port 25 open VPS benchmarks (${cleanFullRows.length} all-MX SMTP 220 & zero-DNSBL clean nodes): per-provider reachability, DNSBL & RIR IP.`
    : `汇总 ${totalOpenCount} 台实测放行出站 TCP 25 端口的 VPS（含 ${cleanFullRows.length} 台实测邮局全通且 DNSBL 零命中节点，另附 ${blockedNodes.length} 台默认封禁机型），对比各家邮局 SMTP 220 连通状态、黑名单记录与原生 IP。`;
  const lead = isEn
    ? `Outbound TCP port 25 (SMTP 220) per-provider connectivity and DNSBL blacklist results across ${totalOpenCount + blockedNodes.length} tested VPS instances—separating ${cleanFullRows.length} all-MX reachable zero-DNSBL nodes from ${caveatOpenRows.length} DNSBL-listed or partially blocked nodes and ${blockedNodes.length} hosts blocking port 25 by default.`
    : `基于 ${totalOpenCount + blockedNodes.length} 台 VPS 对 Gmail、Outlook、Yahoo、iCloud、Proton、Fastmail、QQ、163（新版起增测 Mail.ru 与 GMX）各家邮局的出站 TCP 25 端口实测与 DNSBL 黑名单查询，逐家展示连通状态，筛选出 ${cleanFullRows.length} 台全通且零黑名单节点、${caveatOpenRows.length} 台存在黑名单或部分邮局不通节点，并列出 ${blockedNodes.length} 台默认封禁 25 端口的机型供排查参考。`;

  return {
    path,
    title,
    seoTitle,
    heading,
    description,
    lead,
    lastmod: latestDate(matchedPosts.length ? matchedPosts : vpsPosts),
    totalOpenCount,
    cleanFullRows,
    caveatOpenRows,
    blockedNodes,
    items: [...cleanFullRows, ...caveatOpenRows].map((r) => ({
      name: `${r.vendor} ${r.city}`,
      path: r.href,
    })),
  };
}

export interface BgpVpsRow {
  id: string;
  href: string;
  vendor: string;
  vendorHref: string;
  country: string;
  city: string;
  seriesLabel?: string;
  testedDate: string;
  priceLabel: string;
  hasExplicitPrice: boolean;
  hostAsnLabel: string;
  rpkiLabel: string;
  rpkiValid: boolean;
  prefixStackLabel: string;
  upstreamsLabel: string;
  peersAndPathsLabel?: string;
  onboardingNote: string;
  hardwareSummaryLabel: string;
  stackProvenanceLabel: string;
}

export interface BgpVpsHubData {
  path: string;
  title: string;
  seoTitle: string;
  heading: string;
  description: string;
  lead: string;
  lastmod: string;
  rows: BgpVpsRow[];
  posts: CollectionEntry<'posts'>[];
  items: { name: string; path: string }[];
}

export function postQualifiesForBgpVpsHub(
  post: CollectionEntry<'posts'>,
): boolean {
  return (
    !post.data.draft &&
    post.data.kind === 'review' &&
    post.data.reviewType === 'vps' &&
    post.data.bgpSession === true
  );
}

function parseDirectUpstreamsShort(rawCell: string | undefined): string {
  if (!rawCell) return '—';
  const items: string[] = [];
  for (const part of rawCell.split(/[、,，;；]/)) {
    const trimmed = part
      .replace(/（[^）]*）/g, '')
      .replace(/\([^)]*\)/g, '')
      .trim();
    const m = trimmed.match(/^(AS\d+)\s*(.*)$/i);
    if (!m) continue;
    const asn = m[1].toUpperCase();
    const orgWords = m[2].trim().split(/\s+/).filter(Boolean).slice(0, 2);
    const shortOrg = orgWords.join(' ');
    items.push(shortOrg ? `${asn} ${shortOrg}` : asn);
    if (items.length >= 3) break;
  }
  return items.length ? items.join(' · ') : '—';
}

function extractBgpOnboardingNote(
  post: CollectionEntry<'posts'>,
  isEn: boolean,
): string {
  const rawTerms = isEn
    ? (post.data.en?.terms ?? post.data.terms ?? '')
    : (post.data.terms ?? '');
  const notes: string[] = [];
  const oneTimeFeeMatch = rawTerms.match(
    /((?:NT\$|HK\$|US\$|\$|€|£)\s*\d+(?:\.\d+)?)\s*(?:one-time|一次性)[^;；,，。]*?BGP/i,
  );
  if (oneTimeFeeMatch) {
    const fee = oneTimeFeeMatch[1].replace(/\s+/g, '');
    notes.push(isEn ? `${fee} one-time BGP add-on` : `${fee} 一次性附加开通`);
  }
  if (/LIR/i.test(rawTerms)) {
    notes.push(isEn ? 'LIR service available' : '同平台提供 LIR 服务');
  }
  const kycMatch = rawTerms.match(
    /(?:Level\s*\d+\s*KYC|等级\s*\d+\s*KYC|\bKYC\b)/i,
  );
  if (kycMatch) {
    const rawKyc = kycMatch[0].trim();
    if (/1/.test(rawKyc)) {
      notes.push(isEn ? 'Level 1 KYC required' : '需等级 1 KYC');
    } else {
      notes.push(isEn ? 'KYC required' : '需实名 KYC');
    }
  }
  if (!notes.length) {
    return isEn ? 'Standard BGP Session option' : '常规支持开通 BGP Session';
  }
  return notes.join(' · ');
}

export function buildBgpVpsHub(
  publishedPosts: CollectionEntry<'posts'>[],
  locale: Locale = 'zh',
): BgpVpsHubData {
  const isEn = locale === 'en';
  const matchedPosts = publishedPosts.filter(postQualifiesForBgpVpsHub);
  const rows: BgpVpsRow[] = [];

  for (const post of matchedPosts) {
    const baseSummary = buildVendorHubSummary(post.data.vendor, [post], locale);
    const baseRow = baseSummary.rows[0];
    if (!baseRow) continue;

    const ipRow = extractIpComparisonRow(post, locale, false);
    const netSec = findSection(post.data.review, '网络信息');
    const bgpTables = tableBlocks(netSec).filter((t) =>
      t.headers?.includes('宣告前缀'),
    );
    const v4Bgp = bgpTables.find(
      (t) =>
        (t.headings ?? []).some((h) => h.includes('IPv4')) ||
        !(t.rows?.[0]?.[0] ?? '').includes(':'),
    );
    const v6Bgp = bgpTables.find(
      (t) =>
        (t.headings ?? []).some((h) => h.includes('IPv6')) ||
        (t.rows?.[0]?.[0] ?? '').includes(':'),
    );

    const v4Row = v4Bgp?.rows?.[0];
    const v6Row = v6Bgp?.rows?.[0];

    const v4Mask = (v4Row?.[0] ?? '').match(/\/\d+/)?.[0] ?? '';
    const v6Mask = (v6Row?.[0] ?? '').match(/\/\d+/)?.[0] ?? '';
    const prefixStackLabel =
      v4Mask && v6Mask
        ? isEn
          ? `Dual-Stack (v4 ${v4Mask} · v6 ${v6Mask})`
          : `双栈（v4 ${v4Mask} · v6 ${v6Mask}）`
        : v4Mask
          ? `IPv4 ${v4Mask}`
          : (ipRow?.stackProvenanceLabel ?? (isEn ? 'Dual-Stack' : '双栈'));

    const rawOriginAsn = (v4Row?.[1] ?? v6Row?.[1] ?? '')
      .replace(/（/g, ' (')
      .replace(/）/g, ')')
      .trim();
    const hostAsnLabel = rawOriginAsn || ipRow?.asnAndOrgLabel || '—';

    const v4Rpki = (v4Row?.[2] ?? '').trim().toLowerCase();
    const v6Rpki = (v6Row?.[2] ?? '').trim().toLowerCase();
    const rpkiValid = v4Rpki === 'valid' && (!v6Rpki || v6Rpki === 'valid');
    const rpkiLabel = rpkiValid
      ? 'RPKI Valid'
      : v4Rpki
        ? `RPKI ${v4Rpki}`
        : isEn
          ? 'RPKI Unverified'
          : 'RPKI 未签名';

    const upstreamsLabel = parseDirectUpstreamsShort(v4Row?.[5] ?? v6Row?.[5]);
    const v4Paths = (v4Row?.[3] ?? '').trim();
    const v4Peers = (v4Row?.[4] ?? '').trim();
    const peersAndPathsLabel =
      v4Paths && v4Peers
        ? isEn
          ? `IPv4 observed across ${v4Paths} paths / ${v4Peers} peers`
          : `IPv4 观测 ${v4Paths} 条路径 / ${v4Peers} 个对等体`
        : undefined;

    const hwParts = [baseRow.diskIopsLabel, baseRow.stealLabel].filter(
      (s): s is string => Boolean(s && s !== '—'),
    );
    const vendorSlug = vendorHubSlug(post.data.vendor);

    rows.push({
      id: baseRow.id,
      href: baseRow.href,
      vendor: vendorDisplayName(post.data.vendor, locale),
      vendorHref: localePath(`/vendors/${vendorSlug}/`, locale),
      country: baseRow.country,
      city: baseRow.city,
      seriesLabel: baseRow.seriesLabel,
      testedDate: baseRow.testedDate,
      priceLabel: baseRow.priceLabel,
      hasExplicitPrice: baseRow.hasExplicitPrice,
      hostAsnLabel,
      rpkiLabel,
      rpkiValid,
      prefixStackLabel,
      upstreamsLabel,
      peersAndPathsLabel,
      onboardingNote: extractBgpOnboardingNote(post, isEn),
      hardwareSummaryLabel: hwParts.join(' · ') || '—',
      stackProvenanceLabel:
        ipRow?.stackProvenanceLabel ?? (isEn ? 'Native IP' : '原生 IP'),
    });
  }

  rows.sort(
    (a, b) =>
      Number(b.rpkiValid) - Number(a.rpkiValid) ||
      b.testedDate.localeCompare(a.testedDate),
  );

  const count = rows.length;
  const path = localePath('/bgp-vps/', locale);
  const title = isEn ? 'BGP Session VPS' : 'BGP Session VPS 实测对比';
  const seoTitle = isEn
    ? 'BGP Session VPS Benchmarks (Host ASN, Upstreams & RPKI) · LowEndAFF'
    : 'BGP Session VPS 实测对比（宿主机 ASN / 直接上游 / RPKI） · LowEndAFF';
  const heading = isEn
    ? 'BGP Session VPS Benchmarks'
    : 'BGP Session VPS 实测对比';
  const description = isEn
    ? `Compare ${count} verified BGP Session VPS ${count === 1 ? 'benchmark' : 'benchmarks'}: host ASN, RPKI status, observed direct upstreams, dual-stack prefixes & setup terms.`
    : `收录 ${count} 台经人工核实常规套餐支持开通 BGP Session 的 VPS 实测记录，对比宿主机 ASN、RPKI 状态、观测到的直接上游、双栈网络与开通条件。`;
  const lead = isEn
    ? 'Hands-on benchmarks of VPS plans manually verified to offer BGP sessions on standard retail tiers, comparing host ASNs, RPKI status, observed direct upstreams, and setup requirements. Temporary promo-only giveaways and undocumented custom setups are excluded.'
    : '仅收录人工核实常规在售套餐支持开通 BGP Session 的 VPS 实测记录，对比宿主机 ASN、RPKI 状态、观测到的直接上游与开通条件；仅限短期活动赠送或未公开开通方式的商家不计入本表。';

  return {
    path,
    title,
    seoTitle,
    heading,
    description,
    lead,
    lastmod: latestDate(matchedPosts.length ? matchedPosts : publishedPosts),
    rows,
    posts: matchedPosts,
    items: rows.map((r) => ({
      name: `${r.vendor} ${r.city}`,
      path: r.href,
    })),
  };
}

export interface LeasedLineVpsRow {
  id: string;
  href: string;
  vendor: string;
  vendorHref: string;
  country: string;
  city: string;
  seriesLabel?: string;
  testedDate: string;
  priceLabel: string;
  hasExplicitPrice: boolean;
  kind: LeasedLineKind;
  kindLabel: string;
  access: LeasedLineAccessMode;
  accessBadgeLabel: string;
  directionLabel: string;
  routeWithKindLabel: string;
  internalRttLabel: string;
  internalRttMs?: number;
  accessDetailLabel: string;
  restrictionsLabel: string;
  ipKindLabel: string;
  asnLabel: string;
  netflix: UnlockCell;
  disney: UnlockCell;
  chatgpt?: UnlockCell;
}

export interface LeasedLineVpsHubData {
  path: string;
  title: string;
  seoTitle: string;
  heading: string;
  description: string;
  lead: string;
  lastmod: string;
  rows: LeasedLineVpsRow[];
  directCount: number;
  cloudFrontCount: number;
  posts: CollectionEntry<'posts'>[];
  items: { name: string; path: string }[];
}

export function postQualifiesForLeasedLineHub(
  post: CollectionEntry<'posts'>,
): boolean {
  return (
    !post.data.draft &&
    post.data.kind === 'review' &&
    post.data.reviewType === 'vps' &&
    Boolean(post.data.leasedLine)
  );
}

export function buildLeasedLineVpsHub(
  publishedPosts: CollectionEntry<'posts'>[],
  locale: Locale = 'zh',
): LeasedLineVpsHubData {
  const isEn = locale === 'en';
  const matchedPosts = publishedPosts.filter(postQualifiesForLeasedLineHub);
  const rows: LeasedLineVpsRow[] = [];

  for (const post of matchedPosts) {
    const ll = post.data.leasedLine;
    if (!ll) continue;
    const enLl = post.data.en?.leasedLine;
    const baseSummary = buildVendorHubSummary(post.data.vendor, [post], locale);
    const baseRow = baseSummary.rows[0];
    if (!baseRow) continue;

    const vendorSlug = vendorHubSlug(post.data.vendor);
    rows.push({
      id: baseRow.id,
      href: baseRow.href,
      vendor: vendorDisplayName(post.data.vendor, locale),
      vendorHref: localePath(`/vendors/${vendorSlug}/`, locale),
      country: baseRow.country,
      city: baseRow.city,
      seriesLabel: baseRow.seriesLabel,
      testedDate: baseRow.testedDate,
      priceLabel: baseRow.priceLabel,
      hasExplicitPrice: baseRow.hasExplicitPrice,
      kind: ll.kind,
      kindLabel: formatLeasedLineKind(ll.kind),
      access: ll.access,
      accessBadgeLabel:
        ll.access === 'cloud-front'
          ? isEn
            ? 'Cloud Front-End'
            : '需云厂前置'
          : isEn
            ? 'Direct Ingress'
            : '公网直连入口',
      directionLabel: formatLeasedLineDirection(ll, enLl, locale),
      routeWithKindLabel: formatLeasedLineRouteWithKind(ll, enLl, locale),
      internalRttMs: ll.internalRttMs,
      internalRttLabel:
        ll.internalRttMs !== undefined
          ? isEn
            ? `Internal RTT ${ll.internalRttMs} ms`
            : `端内延迟 ${ll.internalRttMs} ms`
          : isEn
            ? 'Internal RTT —'
            : '端内延迟 —',
      accessDetailLabel: formatLeasedLineAccessLabel(ll, enLl, locale),
      restrictionsLabel: formatLeasedLineRestrictionsShort(ll, enLl, locale),
      ipKindLabel: baseRow.ipKindLabel,
      asnLabel: baseRow.asnCode ?? baseRow.asnFull ?? '—',
      netflix: baseRow.netflix,
      disney: baseRow.disney,
      ...(baseRow.chatgpt ? { chatgpt: baseRow.chatgpt } : {}),
    });
  }

  rows.sort(
    (a, b) =>
      (a.internalRttMs ?? 9999) - (b.internalRttMs ?? 9999) ||
      b.testedDate.localeCompare(a.testedDate),
  );

  const count = rows.length;
  const directCount = rows.filter((r) => r.access === 'direct').length;
  const cloudFrontCount = rows.filter((r) => r.access === 'cloud-front').length;
  const path = localePath('/leased-line-vps/', locale);
  const title = isEn ? 'Leased-Line VPS' : '专线 VPS 实测对比';
  const seoTitle = isEn
    ? 'Leased-Line VPS Benchmarks (IEPL, IPLC & IX) · LowEndAFF'
    : '专线 VPS（IEPL / IPLC / IX）实测对比 · LowEndAFF';
  const heading = isEn
    ? 'Leased-Line VPS (IEPL / IPLC / IX) Benchmarks'
    : '专线 VPS（IEPL / IPLC / IX）实测对比';
  const description = isEn
    ? `Compare ${count} IEPL, IPLC & IX leased-line VPS ${count === 1 ? 'benchmark' : 'benchmarks'}: direct vs. cloud front-end ingress, internal RTT, exit IP unlock & global routes.`
    : `收录 ${count} 台 IEPL、IPLC 与 IX 专线 VPS 实测记录，横向对比公网直连与国内云厂商前置要求、端内实测延迟、海外出口 IP 解锁与国际互联表现。`;
  const lead = isEn
    ? 'Hands-on benchmarks of cross-border leased-line VPS instances (IEPL, IPLC, and cloud-interconnect IX), comparing direct public ingress vs. required domestic cloud front-ends, measured internal RTT, overseas exit IP reputation, streaming unlock, and global connectivity.'
    : '收录 IEPL、IPLC 与上云互联 IX 等跨境专线 VPS 实测记录，重点对比公网直连入口（含省级白名单）与需国内云厂商前置机中转的接入条件、端内实测延迟，以及海外出口 IP 原生归属、流媒体解锁与国际互联表现。';

  return {
    path,
    title,
    seoTitle,
    heading,
    description,
    lead,
    lastmod: latestDate(matchedPosts.length ? matchedPosts : publishedPosts),
    rows,
    directCount,
    cloudFrontCount,
    posts: matchedPosts,
    items: rows.map((r) => ({
      name: `${formatLeasedLineAccessShort(postById(matchedPosts, r.id)?.data.leasedLine ?? { kind: r.kind, access: r.access, entryCity: '', exitCity: '', frontProviders: [] }, postById(matchedPosts, r.id)?.data.en?.leasedLine, locale)} · ${r.vendor} ${r.city}`,
      path: r.href,
    })),
  };
}

function postById(
  posts: CollectionEntry<'posts'>[],
  id: string,
): CollectionEntry<'posts'> | undefined {
  return posts.find((p) => (p.data.recordId ?? p.id) === id);
}

export interface VpsTopicCardNode {
  label: string;
  href: string;
  country: string;
}

export interface VpsTopicCard {
  key: FeatureHubNavLink['key'];
  href: string;
  icon: string;
  title: string;
  ruleBadge: string;
  isStrictCurated: boolean;
  countBadge: string;
  summary: string;
  sampleNodes: VpsTopicCardNode[];
}

export interface VpsTopicsDirectoryData {
  path: string;
  title: string;
  seoTitle: string;
  heading: string;
  description: string;
  lead: string;
  lastmod: string;
  vpsCount: number;
  dedicatedCount: number;
  cards: VpsTopicCard[];
  items: { name: string; path: string }[];
}

export function buildVpsTopicsDirectory(
  publishedPosts: CollectionEntry<'posts'>[],
  locale: Locale = 'zh',
): VpsTopicsDirectoryData {
  const isEn = locale === 'en';
  const cleanPosts = publishedPosts.filter(
    (p) => !p.data.draft && p.data.kind === 'review',
  );
  const vpsCount = cleanPosts.filter((p) => p.data.reviewType === 'vps').length;
  const dedicatedCount = cleanPosts.filter(
    (p) => p.data.reviewType === 'dedicated',
  ).length;

  const resHub = buildResidentialIpHub(cleanPosts, locale);
  const nativeHub = buildNativeIpHub(cleanPosts, locale);
  const cnHub = buildChinaRoutesHub(cleanPosts, locale);
  const storageHub = buildStorageVpsHub(cleanPosts, locale);
  const port25Hub = buildPort25VpsHub(cleanPosts, locale);
  const bgpHub = buildBgpVpsHub(cleanPosts, locale);
  const leasedLineHub = buildLeasedLineVpsHub(cleanPosts, locale);

  const pickSamples = (
    list: { vendor: string; city: string; href: string; country: string }[],
  ): VpsTopicCardNode[] =>
    list.slice(0, 3).map((r) => ({
      label: `${r.vendor} · ${r.city}`,
      href: r.href,
      country: r.country,
    }));

  const cards: VpsTopicCard[] = [
    {
      key: 'residential-ip',
      href: resHub.path,
      icon: 'home-4-line',
      title: resHub.title,
      ruleBadge: isEn ? 'Verified ISP Only' : '人工核实 · 家宽 ISP',
      isStrictCurated: true,
      countBadge: isEn
        ? `${resHub.rows.length} ${resHub.rows.length === 1 ? 'node' : 'nodes'}`
        : `${resHub.rows.length} 台实测`,
      summary: isEn
        ? 'Operated by verified local FTTH, cable, or consumer broadband ISPs, kept separate from standard datacenter Native IPs.'
        : '仅收录核实由当地家庭光纤或有线宽带 ISP 运营（或共享家宽地址池）的机型，与普通机房原生 IP 分开统计。',
      sampleNodes: pickSamples(resHub.rows),
    },
    {
      key: 'native-ip',
      href: nativeHub.path,
      icon: 'shield-line',
      title: nativeHub.title,
      ruleBadge: isEn ? 'RIR × DC × 5-GeoIP' : 'RIR 顶层 × 机房 × 五源定位',
      isStrictCurated: false,
      countBadge: isEn
        ? `${nativeHub.totalNativeCount} IPv4 nodes`
        : `${nativeHub.totalNativeCount} 台原生 IPv4`,
      summary: isEn
        ? `${nativeHub.cleanNativeRows.length} zero-Datacenter-flag nodes and ${nativeHub.datacenterNativeRows.length} standard RIR-matched hosting prefixes.`
        : `含 ${nativeHub.cleanNativeRows.length} 台未命中机房属性标记节点与 ${nativeHub.datacenterNativeRows.length} 台常规机房原生段，排除子段 WHOIS 改国广播 IP。`,
      sampleNodes: pickSamples([
        ...nativeHub.cleanNativeRows,
        ...nativeHub.datacenterNativeRows,
      ]),
    },
    {
      key: 'premium-network',
      href: cnHub.path,
      icon: 'route-line',
      title: cnHub.title,
      ruleBadge: isEn
        ? 'CN2 · AS9929 · CMIN2 Only'
        : '普通网走 CN2 / 9929 / CMIN2',
      isStrictCurated: false,
      countBadge: isEn
        ? `${cnHub.totalCount} premium ${cnHub.totalCount === 1 ? 'node' : 'nodes'}`
        : `${cnHub.totalCount} 台精品回程`,
      summary: isEn
        ? `Includes only VMs routing standard 163 / 169 / CMNET traffic over CN2, AS9929, or CMIN2: ${cnHub.triCarrierRows.length} tri-carrier, ${cnHub.dualCarrierRows.length} dual-carrier, and ${cnHub.singleCarrierRows.length} single-carrier.`
        : `仅收录对大陆普通网络（163 / 169 / CMNET）实测回程走 CN2、AS9929 或 CMIN2 的机型：含 ${cnHub.triCarrierRows.length} 台三网精品、${cnHub.dualCarrierRows.length} 台双网精品与 ${cnHub.singleCarrierRows.length} 台单网精品。`,
      sampleNodes: pickSamples([
        ...cnHub.triCarrierRows,
        ...cnHub.dualCarrierRows,
        ...cnHub.singleCarrierRows,
      ]),
    },
    {
      key: 'storage-vps',
      href: storageHub.path,
      icon: 'storage-line',
      title: storageHub.title,
      ruleBadge: isEn ? 'Verified Storage VPS' : '人工核实 · 专项大盘鸡',
      isStrictCurated: true,
      countBadge: isEn
        ? `${storageHub.rows.length} ${storageHub.rows.length === 1 ? 'node' : 'nodes'}`
        : `${storageHub.rows.length} 台实测`,
      summary: isEn
        ? 'Dedicated Storage VPS instances delivered with multi-TB HDD/Ceph volumes, comparing disk layout, fio I/O, and traffic rules.'
        : '仅收录本机实际交付并测试大容量数据盘的专项大盘鸡机型，对比双盘结构、fio 读写速度与流量带宽规则。',
      sampleNodes: pickSamples(storageHub.rows),
    },
    {
      key: 'port-25-vps',
      href: port25Hub.path,
      icon: 'mail-send-line',
      title: port25Hub.title,
      ruleBadge: isEn ? 'Multi-MX SMTP 220 × DNSBL' : '多邮局逐家连通 × DNSBL',
      isStrictCurated: false,
      countBadge: isEn
        ? `${port25Hub.cleanFullRows.length} clean · ${port25Hub.blockedNodes.length} blocked`
        : `${port25Hub.cleanFullRows.length} 台全通零黑名单 · ${port25Hub.blockedNodes.length} 台默认封禁`,
      summary: isEn
        ? 'Per-provider outbound TCP 25 tests to Gmail, Outlook, Yahoo, iCloud, Proton, Fastmail, QQ, 163, Mail.ru & GMX paired with DNSBL checks.'
        : '逐家展示连接 Gmail、Outlook、QQ、163（新版含 Mail.ru 与 GMX）等邮局 25 端口的 SMTP 220 状态，并核对 DNSBL 黑名单与默认封禁名单。',
      sampleNodes: pickSamples([
        ...port25Hub.cleanFullRows,
        ...port25Hub.caveatOpenRows,
      ]),
    },
    {
      key: 'bgp-vps',
      href: bgpHub.path,
      icon: 'chart-network-line',
      title: bgpHub.title,
      ruleBadge: isEn ? 'Verified BGP Session' : '人工核实 · BGP Session',
      isStrictCurated: true,
      countBadge: isEn
        ? `${bgpHub.rows.length} ${bgpHub.rows.length === 1 ? 'node' : 'nodes'}`
        : `${bgpHub.rows.length} 台实测`,
      summary: isEn
        ? 'Curated VPS plans offering BGP sessions on standard retail tiers, comparing host ASNs, RPKI status, direct upstreams, and setup terms.'
        : '仅收录常规在售套餐明确支持开通 BGP Session 的机型，对比宿主机 ASN、RPKI 状态、观测到的直接上游与开通条件。',
      sampleNodes: pickSamples(bgpHub.rows),
    },
    {
      key: 'leased-line-vps',
      href: leasedLineHub.path,
      icon: 'transfer-3-line',
      title: leasedLineHub.title,
      ruleBadge: isEn ? 'IEPL · IPLC · IX' : '人工核实 · 专线与上云互联',
      isStrictCurated: true,
      countBadge: isEn
        ? `${leasedLineHub.rows.length} ${leasedLineHub.rows.length === 1 ? 'node' : 'nodes'}`
        : `${leasedLineHub.rows.length} 台实测`,
      summary: isEn
        ? 'Cross-border IEPL, IPLC & IX leased-line VPS instances comparing direct public ingress vs. domestic cloud front-end rules, internal RTT, exit IP unlock & global connectivity.'
        : '收录 IEPL、IPLC 与上云互联 IX 专线机型，对比公网直连与国内云厂前置门槛、端内实测延迟、海外出口 IP 解锁与国际互联表现。',
      sampleNodes: pickSamples(leasedLineHub.rows),
    },
  ];

  const path = localePath('/topics/', locale);
  const title = isEn ? 'VPS Topics' : 'VPS 专题';
  const seoTitle = isEn
    ? 'VPS Topics & Feature Comparison Tables (IP, Routes, Storage, BGP & Leased Line) · LowEndAFF'
    : 'VPS 专题与实测对比目录（家宽 IP / 原生 IP / 精品回程 / 大盘鸡 / 25 端口 / BGP / 专线） · LowEndAFF';
  const heading = isEn
    ? 'VPS Topics & Feature Comparison Directory'
    : 'VPS 专题与实测横向对比目录';
  const description = isEn
    ? `Explore 7 data-driven VPS comparison hubs across ${vpsCount} benchmarks: Residential IP, Native IP, China Routes, Storage, Port 25, BGP & Leased Line.`
    : `汇总 LowEndAFF 基于 ${vpsCount} 篇 VPS 实测整理的七个对比专题：家宽 IP、RIR 原生 IP、三网精品回程、存储型大盘鸡、开放 25 端口邮局、BGP Session 与专线 VPS。`;
  const lead = isEn
    ? `Side-by-side VPS comparison tables built from ${vpsCount} hands-on benchmarks across Residential IP, RIR Native IP, China Premium Routes, Storage I/O, Port 25 Mail, BGP Sessions, and Leased-Line VPS, alongside regional and provider directories.`
    : `按家宽 IP、RIR 原生 IP、三网精品回程、大容量存储、25 端口邮局、BGP Session 与专线 VPS 七个维度汇总全站 ${vpsCount} 篇 VPS 实测数据，下方同时附按国家/地区与服务商归档的专题入口。`;

  return {
    path,
    title,
    seoTitle,
    heading,
    description,
    lead,
    lastmod: latestDate(cleanPosts),
    vpsCount,
    dedicatedCount,
    cards,
    items: cards.map((c) => ({ name: c.title, path: c.href })),
  };
}
