import type { CollectionEntry } from 'astro:content';
import { localePath, vendorDisplayName, type Locale } from './i18n.ts';
import type { Review, ReviewBlock, ReviewSection } from './review-model.ts';
import { vendorHubSlug } from './topic-hubs.ts';
import {
  buildVendorHubSummary,
  type CarrierRouteSummary,
  type UnlockCell,
} from './vendor-hub-summary.ts';

export interface FeatureHubNavLink {
  key: 'residential-ip' | 'native-ip' | 'premium-network';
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
    : '收录经人工核验由真实家庭光纤宽带、有线电视或本地居民接入网 ISP 运营（或共享真实家宽自治域地址池）的 VPS 实测档案，与常规机房原生 IP（Native IP）严格区分。';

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
    : `基于 LowEndAFF 实机检测报告自动聚合 ${totalNativeCount} 台原生 IPv4 VPS（另附 ${v6OnlyNativeRows.length} 台 IPv6 单栈原生双栈机型），统一经「RIR 顶层分配国 × 物理机房国 × 5 源 GeoIP 共识」三维交叉核验。`;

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
  premiumRows: ChinaRouteRow[];
  directRows: ChinaRouteRow[];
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
  return row.routes.some(
    (r) => r.tier === 'premium' || r.tier === 'mixed' || r.tier === 'direct',
  );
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

  const premiumRows: ChinaRouteRow[] = [];
  const directRows: ChinaRouteRow[] = [];

  for (const post of vpsPosts) {
    const baseSummary = buildVendorHubSummary(post.data.vendor, [post], locale);
    const baseRow = baseSummary.rows[0];
    if (!baseRow) continue;

    const premiumCount = baseRow.routes.filter(
      (r) => r.tier === 'premium',
    ).length;
    const directOrBetterCount = baseRow.routes.filter(
      (r) => r.tier === 'premium' || r.tier === 'mixed' || r.tier === 'direct',
    ).length;

    if (directOrBetterCount === 0) continue;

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

    if (premiumCount >= 2) {
      premiumRows.push(row);
    } else {
      directRows.push(row);
    }
  }

  premiumRows.sort(
    (a, b) =>
      b.premiumCount - a.premiumCount ||
      a.overallMedianMs - b.overallMedianMs ||
      b.testedDate.localeCompare(a.testedDate),
  );
  directRows.sort(
    (a, b) =>
      a.overallMedianMs - b.overallMedianMs ||
      b.directOrBetterCount - a.directOrBetterCount ||
      b.testedDate.localeCompare(a.testedDate),
  );

  const totalCount = premiumRows.length + directRows.length;
  const includedIds = new Set([...premiumRows, ...directRows].map((r) => r.id));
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
    ? `Compare ${totalCount} Premium Network & China-optimized VPS benchmarks (${premiumRows.length} multi-carrier CN2 GIA, AS9929 & CMIN2 nodes): return ASNs, TCP RTT & 4K IOPS.`
    : `基于逐跳回程与 TCP 延迟实测，横向对比 ${premiumRows.length} 台 Premium Network 多网精品回程 VPS（CN2 GIA / AS9929 / CMIN2）与 ${directRows.length} 台直连回国机型的三网走向、延迟中位数与 IOPS。`;
  const lead = isEn
    ? `Side-by-side Mainland China return-route comparison across ${totalCount} offshore VPS benchmarks, separating multi-carrier commercial Premium Network routes (${premiumRows.length} CN2 GIA / CTGNet, AS9929 & CMIN2 nodes) from single-carrier and regional direct backbones (${directRows.length} nodes).`
    : `基于 LowEndAFF 实机 6 列脱敏回程路由表与全国多城 TCP 握手探测，横向汇总 ${totalCount} 台境外 VPS 的三网回国表现，严格区分多网商业精品回程（${premiumRows.length} 台）与单网精品 / 常规直连机型（${directRows.length} 台）。`;

  return {
    path,
    title,
    seoTitle,
    heading,
    description,
    lead,
    lastmod: latestDate(matchedPosts.length ? matchedPosts : vpsPosts),
    premiumRows,
    directRows,
    items: [...premiumRows, ...directRows].map((r) => ({
      name: `${r.vendor} ${r.city}`,
      path: r.href,
    })),
  };
}
