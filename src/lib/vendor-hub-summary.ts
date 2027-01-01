import type { CollectionEntry } from 'astro:content';
import { vendorDisplayName, type Locale } from './i18n.ts';
import { comparePostOrder } from './post-sort.ts';
import { postPath } from './records.ts';
import { getReviewTypeLabel, type ReviewType } from './review-types.ts';
import type { Review, ReviewBlock, ReviewSection } from './review-model.ts';
import {
  formatLeasedLineAccessShort,
  formatLeasedLineDirection,
  formatLeasedLineKind,
} from './leased-line.ts';
import { stripLeadingFlags } from './title-clean.ts';

export interface UnlockCell {
  status: 'ok' | 'partial' | 'no' | 'unknown';
  region?: string;
  method?: string;
  label: string;
}

export interface CarrierRouteSummary {
  carrier: 'ct' | 'cu' | 'cm' | 'leased';
  carrierLabel: string;
  routeLabel: string;
  tier: 'premium' | 'mixed' | 'direct' | 'intl' | 'leased';
}

export interface VendorCityRow {
  id: string;
  href: string;
  vendor: string;
  displayVendor: string;
  country: string;
  location: string;
  city: string;
  seriesLabel?: string;
  reviewType: ReviewType;
  reviewTypeLabel: string;
  testedDate: string;
  priceLabel: string;
  shortPrice?: string;
  hasExplicitPrice: boolean;
  cpuLabel: string;
  sysbenchLabel?: string;
  stealLabel?: string;
  diskIopsLabel: string;
  routes: CarrierRouteSummary[];
  ipKindLabel: string;
  isResidentialIp: boolean;
  v4Native: boolean;
  asnFull?: string;
  asnCode?: string;
  netflix: UnlockCell;
  disney: UnlockCell;
  chatgpt?: UnlockCell;
}

export interface VendorPolicyLink {
  label: string;
  href: string;
}

export interface VendorBuyingSummary {
  asnLabel: string;
  paymentAndKycLabel: string;
  billingAndRefundLabel: string;
  coupon?: string;
  purchaseUrl?: string;
  affiliate: boolean;
  officialLinks: VendorPolicyLink[];
}

export interface VendorHubSummary {
  rows: VendorCityRow[];
  buying: VendorBuyingSummary;
  hasMixedReviewTypes: boolean;
  primaryTypeLabel: string;
  lowestPriceShort?: string;
  primaryAsnShort?: string;
  hasChinaPremiumRoutes: boolean;
}

const US_EU_TRANSIT_ASNS = new Set([
  'AS3356', // Lumen
  'AS174', // Cogent
  'AS1299', // Arelion
  'AS6939', // Hurricane Electric
  'AS2914', // NTT
  'AS3257', // GTT
  'AS6453', // Tata
  'AS6461', // Zayo
  'AS701', // Verizon
  'AS1239', // Sprint
  'AS3549', // Lumen / Global Crossing
]);

const APAC_COUNTRIES = new Set([
  'HK',
  'MO',
  'TW',
  'JP',
  'KR',
  'SG',
  'MY',
  'TH',
  'VN',
  'PH',
  'ID',
]);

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
  if (!table?.rows) return {};
  const out: Record<string, string> = {};
  for (const row of table.rows) {
    if (row.length >= 2 && row[0]) out[row[0].trim()] = (row[1] ?? '').trim();
  }
  return out;
}

function cleanCpuModel(rawCpu: string | undefined): string {
  if (!rawCpu) return '';
  const modelPart = rawCpu.includes('/')
    ? rawCpu.split('/').slice(1).join('/').trim()
    : rawCpu.trim();
  return modelPart
    .replace(/\(R\)|\(TM\)/gi, '')
    .replace(/\b\d+-Core Processor\b/gi, '')
    .replace(/\bProcessor\b/gi, '')
    .replace(/\bCPU\b/g, '')
    .replace(/@\s*[\d.]+\s*GHz/i, '')
    .replace(/\(.*?\)/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function extractCoreCount(
  rawCores: string | undefined,
  reviewType: ReviewType,
  locale: Locale,
): string {
  if (!rawCores) return '';
  if (reviewType === 'dedicated') {
    const parts =
      rawCores
        .split('（')[0]
        ?.split('/')
        .map((s) => s.trim()) ?? [];
    if (parts.length >= 2 && /^\d+$/.test(parts[1]!)) {
      return locale === 'en' ? `${parts[1]}C` : `${parts[1]} 核`;
    }
  }
  const first = rawCores.split('/')[0]?.trim();
  if (first && /^\d+$/.test(first)) {
    return `${first} vCPU`;
  }
  return '';
}

function formatIopsCount(raw: string | undefined): string | null {
  if (!raw) return null;
  const num = Number(raw.replace(/,/g, '').trim());
  if (!Number.isFinite(num) || num <= 0) return null;
  if (num >= 1000) {
    const k = num >= 100000 ? (num / 1000).toFixed(0) : (num / 1000).toFixed(1);
    return `${k.replace(/\.0$/, '')}k`;
  }
  return String(Math.round(num));
}

function formatEventsCount(raw: string | undefined): string | null {
  if (!raw) return null;
  const num = Number(raw.replace(/,/g, '').trim());
  if (!Number.isFinite(num) || num <= 0) return null;
  return Math.round(num).toLocaleString('en-US');
}

function extractSysbenchLabel(review: Review | undefined): string | undefined {
  const cpuSec = findSection(review, 'CPU 性能测试');
  const sbTable = tableBlocks(cpuSec).find((t) =>
    t.headings?.some((h) => /sysbench/i.test(h)),
  );
  if (!sbTable?.rows?.length) return undefined;
  const first = formatEventsCount(sbTable.rows[0]?.[1]);
  if (!first) return undefined;
  if (sbTable.rows.length > 1) {
    const lastRow = sbTable.rows.at(-1);
    const threads = lastRow?.[0]?.trim();
    const multi = formatEventsCount(lastRow?.[1]);
    if (multi && threads && threads !== '1') {
      return `sysbench ${first} / ${multi} (${threads}T)`;
    }
  }
  return `sysbench ${first} ev/s`;
}

function extractStealLabel(
  review: Review | undefined,
  reviewType: ReviewType,
  locale: Locale,
): string | undefined {
  if (reviewType !== 'vps') return undefined;
  const sysSec = findSection(review, '系统信息');
  const codeBlock = (sysSec?.blocks ?? []).find(
    (b) => b.type === 'code' && b.language === 'vm-cpu-telemetry',
  );
  if (!codeBlock || codeBlock.type !== 'code' || !codeBlock.text)
    return undefined;
  try {
    const parsed = JSON.parse(codeBlock.text) as {
      st_pct?: { avg?: number; max?: number };
    };
    const avg = parsed?.st_pct?.avg;
    const max = parsed?.st_pct?.max;
    if (typeof avg !== 'number' || typeof max !== 'number') return undefined;
    const avgStr = avg.toFixed(1);
    const maxStr = max.toFixed(1);
    return locale === 'en'
      ? `%st ${avgStr}% / ${maxStr}%`
      : `%st ${avgStr}% / 峰 ${maxStr}%`;
  } catch {
    return undefined;
  }
}

function extractDiskIops(review: Review | undefined, locale: Locale): string {
  const isEn = locale === 'en';
  const diskSec = findSection(review, '磁盘性能测试');
  const tables = tableBlocks(diskSec);
  const fio = tables.find((t) => t.headers?.includes('块大小'));
  const row4k = fio?.rows?.find((r) => r[0]?.trim().toLowerCase() === '4k');
  if (row4k && row4k.length >= 5) {
    const rIops = formatIopsCount(row4k[2]);
    const wIops = formatIopsCount(row4k[4]);
    if (rIops && wIops) {
      return `${rIops} / ${wIops} IOPS`;
    }
  }
  const devTable = tables.find((t) => t.headers?.includes('容量（GB）'));
  const capIdx = devTable?.headers?.indexOf('容量（GB）') ?? -1;
  const cap = capIdx >= 0 ? devTable?.rows?.[0]?.[capIdx]?.trim() : undefined;
  if (cap) {
    return isEn ? `${cap} GB (fio skipped)` : `${cap} GB（跳过 fio）`;
  }
  return isEn ? '—' : '—';
}

function extractSeriesLabel(
  post: CollectionEntry<'posts'>,
  vendor: string,
  city: string,
  location: string,
  locale: Locale,
): string | undefined {
  const isEn = locale === 'en';
  const rawTitle = stripLeadingFlags(
    isEn ? (post.data.en?.title ?? post.data.title) : post.data.title,
  );
  const displayVendor = vendorDisplayName(vendor, locale);
  let rest = rawTitle;

  for (const prefix of [displayVendor, vendor]) {
    if (prefix && rest.toLowerCase().startsWith(prefix.toLowerCase())) {
      rest = rest.slice(prefix.length).trim();
    }
  }

  // Strip trailing benchmark suffixes
  rest = rest
    .replace(
      /\s*(?:VPS\s*)?(?:Benchmark\s+Review|Server\s+Benchmark\s+Review|测试记录|测评记录|实测记录)\s*$/i,
      '',
    )
    .trim();

  // Strip location / city tokens from the front
  const locTokens = [
    location,
    city,
    ...location.split(/[,，\s]+/).filter((t) => t.length >= 2),
  ].filter(Boolean);
  for (const tok of locTokens) {
    const escaped = tok.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    rest = rest.replace(new RegExp(`^${escaped}[,\\s·-]*`, 'i'), '').trim();
  }
  rest = rest.replace(/\bVPS\b$/i, '').trim();

  if (!rest || rest.length > 26) return undefined;
  return rest;
}

function parseShortPrice(source: string, isEn: boolean): string | undefined {
  const symbolMatch = source.match(
    /(?:CA\$|NT\$|HK\$|US\$|\$|€|£|¥)\s*\d+(?:\.\d+)?(?:\s*\/?\s*(?:yr|year|hr|hour|mo|month|年|小时|时|月))?/i,
  );
  const isoPrefixMatch = !symbolMatch
    ? source.match(
        /\b(MYR|UAH|SGD|CAD|AUD|JPY|KRW|TWD|HKD|EUR|GBP|USD)\s+(\d+(?:\.\d+)?)(?:\s*\/?\s*(?:yr|year|hr|hour|mo|month|年|小时|时|月))?/i,
      )
    : null;
  const isoSuffixMatch =
    !symbolMatch && !isoPrefixMatch
      ? source.match(
          /(\d+(?:\.\d+)?)\s+(MYR|UAH|SGD|CAD|AUD|JPY|KRW|TWD|HKD|EUR|GBP|USD)\b(?:\s*\/?\s*(?:yr|year|hr|hour|mo|month|年|小时|时|月))?/i,
        )
      : null;

  let amountText: string | undefined;
  let contextSlice = source;
  if (symbolMatch) {
    const rawAmt = symbolMatch[0].match(
      /(?:CA\$|NT\$|HK\$|US\$|\$|€|£|¥)\s*\d+(?:\.\d+)?/i,
    )?.[0];
    amountText = rawAmt?.replace(/\s+/g, '').replace(/\.00$/, '');
    contextSlice = symbolMatch[0];
  } else if (isoPrefixMatch) {
    amountText = `${isoPrefixMatch[1].toUpperCase()} ${isoPrefixMatch[2].replace(/\.00$/, '')}`;
    contextSlice = isoPrefixMatch[0];
  } else if (isoSuffixMatch) {
    amountText = `${isoSuffixMatch[1].replace(/\.00$/, '')} ${isoSuffixMatch[2].toUpperCase()}`;
    contextSlice = isoSuffixMatch[0];
  }
  if (!amountText) return undefined;

  let unit = isEn ? '/mo' : '/月';
  if (/\/\s*(?:yr|year)|年/i.test(contextSlice)) {
    unit = isEn ? '/yr' : '/年';
  } else if (/\/\s*(?:hr|hour)|小时|\/\s*时/i.test(contextSlice)) {
    unit = isEn ? '/hr' : '/小时';
  }
  return `${amountText}${unit}`;
}

function extractCompactPrice(
  post: CollectionEntry<'posts'>,
  locale: Locale,
): { label: string; shortPrice?: string; explicit: boolean } {
  const isEn = locale === 'en';
  const raw = isEn ? (post.data.en?.price ?? post.data.price) : post.data.price;
  if (raw) {
    const stripped = raw
      .replace(/（[^）]*）/g, '')
      .replace(/\([^)]*\)/g, '')
      .replace(/\s+/g, ' ')
      .trim();
    const shortPrice = parseShortPrice(stripped, isEn);
    return { label: stripped || raw, shortPrice, explicit: true };
  }

  const buySec = findSection(post.data.review, '买');
  for (const t of tableBlocks(buySec)) {
    const headers = t.headers ?? [];
    const priceIdx = headers.findIndex((h) =>
      /价格|月费|月租|price|monthly/i.test(h),
    );
    if (priceIdx >= 0 && t.rows?.length) {
      const firstCell = t.rows[0]?.[priceIdx]?.trim();
      if (firstCell) {
        const shortPrice = parseShortPrice(firstCell, isEn);
        return {
          label: isEn
            ? `From ${firstCell.replace(/\/月/, '/mo')}`
            : `${firstCell.replace(/\/mo/i, '/月')}起`,
          shortPrice,
          explicit: true,
        };
      }
    }
    if (headers.length === 2 && t.rows?.length) {
      const rentRow = t.rows.find((r) =>
        /月租|月费|价格|price/i.test(r[0] ?? ''),
      );
      if (rentRow?.[1]) {
        const clean = rentRow[1]
          .replace(/（[^）]*）/g, '')
          .replace(/\([^)]*\)/g, '')
          .trim();
        return {
          label: isEn ? clean.replace(/\/\s*月/, '/ mo') : clean,
          shortPrice: parseShortPrice(clean, isEn),
          explicit: true,
        };
      }
    }
  }

  return {
    label: isEn ? 'See plans' : '见套餐表',
    explicit: false,
  };
}

function extractUnlockCell(
  review: Review | undefined,
  serviceName: string,
  locale: Locale,
): UnlockCell {
  const isEn = locale === 'en';
  const unlockSec = findSection(review, '服务解锁测试');
  const ipv4Multi = tableBlocks(unlockSec).find(
    (b) =>
      (b.headings?.[0] ?? 'IPv4') === 'IPv4' &&
      b.headings?.some((h) => h === 'Multination' || h === '国际平台'),
  );
  const row = ipv4Multi?.rows?.find(
    (r) => r[0]?.trim().toLowerCase() === serviceName.toLowerCase(),
  );
  if (!row) {
    return { status: 'unknown', label: '—' };
  }
  const rawStatus = (row[1] ?? '').trim();
  const rawRegion = (row[2] ?? '').trim();
  const rawMethod = (row[3] ?? '').trim();
  const region =
    rawRegion && rawRegion !== '—' && rawRegion !== '-' ? rawRegion : undefined;
  const isDns = /dns/i.test(rawMethod);

  if (rawStatus === '可用' || /^yes|available|unlocked$/i.test(rawStatus)) {
    const suffix = isDns ? ' (DNS)' : '';
    if (region) {
      return {
        status: 'ok',
        region,
        method: rawMethod,
        label: `${region}${suffix}`,
      };
    }
    return {
      status: 'ok',
      method: rawMethod,
      label: isEn ? `Originals${suffix}` : `自制剧${suffix}`,
    };
  }
  if (rawStatus === '仅自制内容' || /originals\s*only/i.test(rawStatus)) {
    const suffix = isDns ? ' (DNS)' : '';
    return {
      status: 'partial',
      region,
      method: rawMethod,
      label: isEn ? `Originals${suffix}` : `自制剧${suffix}`,
    };
  }
  if (rawStatus === '仅网页端' || /^web\s*only$/i.test(rawStatus)) {
    const suffix = isDns ? ' (DNS)' : '';
    return {
      status: 'partial',
      region,
      method: rawMethod,
      label: region
        ? isEn
          ? `Web ${region}${suffix}`
          : `仅网页 ${region}${suffix}`
        : isEn
          ? `Web${suffix}`
          : `仅网页${suffix}`,
    };
  }
  if (rawStatus === '仅客户端' || /^app\s*only$/i.test(rawStatus)) {
    const suffix = isDns ? ' (DNS)' : '';
    return {
      status: 'partial',
      region,
      method: rawMethod,
      label: region
        ? isEn
          ? `App ${region}${suffix}`
          : `仅客户端 ${region}${suffix}`
        : isEn
          ? `App${suffix}`
          : `仅客户端${suffix}`,
    };
  }
  if (rawStatus === '可用（IDC）' || /\bidc\b/i.test(rawStatus)) {
    const suffix = isDns ? ' (DNS)' : '';
    return {
      status: 'partial',
      region,
      method: rawMethod,
      label: region ? `IDC ${region}${suffix}` : `IDC${suffix}`,
    };
  }
  if (
    rawStatus === '不支持' ||
    /拦截|受限|no|blocked|restricted/i.test(rawStatus)
  ) {
    return {
      status: 'no',
      label: isEn ? 'No' : '不支持',
    };
  }
  return {
    status: 'unknown',
    label: isEn ? 'Uncertain' : '未确定',
  };
}

function extractOptionalAiUnlockCell(
  review: Review | undefined,
  serviceName: string,
  locale: Locale,
): UnlockCell | undefined {
  const isEn = locale === 'en';
  const unlockSec = findSection(review, '服务解锁测试');
  const ipv4Ai = tableBlocks(unlockSec).find(
    (b) =>
      (b.headings?.[0] ?? 'IPv4') === 'IPv4' &&
      b.headings?.some(
        (h) => h === 'AI 服务' || h === 'AIGC' || h === 'AI Services',
      ),
  );
  if (!ipv4Ai) return undefined;
  const row = ipv4Ai.rows?.find(
    (r) => r[0]?.trim().toLowerCase() === serviceName.toLowerCase(),
  );
  if (!row) return undefined;

  const rawStatus = (row[1] ?? '').trim();
  const rawRegion = (row[2] ?? '').trim();
  const rawMethod = (row[3] ?? '').trim();
  const region =
    rawRegion && rawRegion !== '—' && rawRegion !== '-' ? rawRegion : undefined;
  const isDns = /dns/i.test(rawMethod);
  const suffix = isDns ? ' (DNS)' : '';

  if (rawStatus === '可用' || /^yes|available|unlocked$/i.test(rawStatus)) {
    return {
      status: 'ok',
      region,
      method: rawMethod,
      label: region
        ? `${region}${suffix}`
        : isEn
          ? `Yes${suffix}`
          : `可用${suffix}`,
    };
  }
  if (rawStatus === '仅网页端' || /^web\s*only$/i.test(rawStatus)) {
    return {
      status: 'partial',
      region,
      method: rawMethod,
      label: region
        ? isEn
          ? `Web ${region}${suffix}`
          : `仅网页 ${region}${suffix}`
        : isEn
          ? `Web${suffix}`
          : `仅网页${suffix}`,
    };
  }
  if (rawStatus === '仅客户端' || /^app\s*only$/i.test(rawStatus)) {
    return {
      status: 'partial',
      region,
      method: rawMethod,
      label: region
        ? isEn
          ? `App ${region}${suffix}`
          : `仅客户端 ${region}${suffix}`
        : isEn
          ? `App${suffix}`
          : `仅客户端${suffix}`,
    };
  }
  if (rawStatus === '可用（IDC）' || /\bidc\b/i.test(rawStatus)) {
    return {
      status: 'partial',
      region,
      method: rawMethod,
      label: region ? `IDC ${region}${suffix}` : `IDC${suffix}`,
    };
  }
  if (
    rawStatus === '不支持' ||
    /拦截|受限|no|blocked|restricted/i.test(rawStatus)
  ) {
    return {
      status: 'no',
      label: isEn ? 'No' : '不支持',
    };
  }
  return {
    status: 'unknown',
    label: isEn ? 'Uncertain' : '未确定',
  };
}

function extractIpKind(
  review: Review | undefined,
  locale: Locale,
  residentialIp = false,
): {
  ipKindLabel: string;
  v4Native: boolean;
  asnFull?: string;
  asnCode?: string;
} {
  const isEn = locale === 'en';
  const netTables = tableBlocks(findSection(review, '网络信息'));
  const bgpTable = netTables.find((t) => t.headers?.includes('起源 ASN'));
  const asnIdx = bgpTable?.headers?.indexOf('起源 ASN') ?? -1;
  const bgpAsnFull =
    asnIdx >= 0 ? bgpTable?.rows?.[0]?.[asnIdx]?.trim() : undefined;

  const ipTables = tableBlocks(findSection(review, 'IP 质量检测'));
  const v4Table = ipTables[0];
  const v4Map = keyValueMap(v4Table);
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

  const asnFull =
    bgpAsnFull ||
    (v4Map['路由宣告 ASN']
      ? v4Map['RIR 网段登记标识（org）']
        ? `${v4Map['路由宣告 ASN']}（${v4Map['RIR 网段登记标识（org）']}）`
        : v4Map['路由宣告 ASN']
      : undefined);
  const asnCode = asnFull?.match(/AS\d+/i)?.[0]?.toUpperCase();

  const v4Raw = v4Map['原生 / 广播判定'] ?? '';
  const v6Raw = v6Map['原生 / 广播判定'] ?? '';
  const v4Native = v4Raw.startsWith('原生');
  const v4Broadcast = v4Raw.startsWith('广播');
  const v6Native = v6Raw.startsWith('原生');
  const v6Broadcast = v6Raw.startsWith('广播');

  let ipKindLabel: string;
  if (residentialIp) {
    ipKindLabel = isEn ? 'Residential ISP' : '家宽 ISP IP';
  } else if (v4Native && (!v6Raw || v6Native)) {
    ipKindLabel = isEn ? 'Native IP' : '原生 IP';
  } else if (v4Broadcast && v6Native) {
    ipKindLabel = isEn ? 'v4 Broadcast · v6 Native' : 'v4 广播 · v6 原生';
  } else if (v4Native && v6Broadcast) {
    ipKindLabel = isEn ? 'v4 Native · v6 Broadcast' : 'v4 原生 · v6 广播';
  } else if (v4Broadcast) {
    ipKindLabel = isEn ? 'Broadcast IP' : '广播 IP';
  } else {
    ipKindLabel = isEn ? 'Datacenter IP' : '机房 IP';
  }

  return { ipKindLabel, v4Native, asnFull, asnCode };
}

interface TraceDigest {
  asns: string[];
  walksCn2: boolean;
  walks9929: boolean;
  walksCmin2: boolean;
  has23764: boolean;
  has4809Or5943: boolean;
  lastRtt?: number;
}

function median(values: number[]): number | undefined {
  if (!values.length) return undefined;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 1
    ? sorted[mid]
    : (sorted[mid - 1]! + sorted[mid]!) / 2;
}

function classifyChinaReturnRoutes(
  post: CollectionEntry<'posts'>,
  locale: Locale,
): CarrierRouteSummary[] {
  const isEn = locale === 'en';
  const review = post.data.review;
  const isApac = APAC_COUNTRIES.has((post.data.country ?? '').toUpperCase());
  const directRttCap = isApac ? 130 : 190;

  const routeBlocks = tableBlocks(findSection(review, '路由追踪')).filter(
    (b) => b.headings?.[0] === '中国境内目标',
  );

  if (!routeBlocks.length) {
    const ll = post.data.leasedLine;
    if (ll) {
      const enLl = post.data.en?.leasedLine;
      const items: CarrierRouteSummary[] = [
        {
          carrier: 'leased',
          carrierLabel: formatLeasedLineKind(ll.kind),
          routeLabel: `${formatLeasedLineDirection(ll, enLl, locale)} · ${formatLeasedLineAccessShort(ll, enLl, locale)}`,
          tier: 'leased',
        },
      ];
      if (ll.internalRttMs !== undefined) {
        items.push({
          carrier: 'leased',
          carrierLabel: isEn ? 'RTT' : '端内',
          routeLabel: `${ll.internalRttMs} ms`,
          tier: 'leased',
        });
      }
      return items;
    }
    return [
      {
        carrier: 'ct',
        carrierLabel: isEn ? 'CT' : '电信',
        routeLabel: '—',
        tier: 'intl',
      },
      {
        carrier: 'cu',
        carrierLabel: isEn ? 'CU' : '联通',
        routeLabel: '—',
        tier: 'intl',
      },
      {
        carrier: 'cm',
        carrierLabel: isEn ? 'CM' : '移动',
        routeLabel: '—',
        tier: 'intl',
      },
    ];
  }

  const parseStandardTraces = (carrierKw: string): TraceDigest[] => {
    const std: TraceDigest[] = [];
    for (const b of routeBlocks) {
      const title = b.headings?.at(-1) ?? '';
      if (!title.includes(carrierKw)) continue;
      if (title.includes('IPv6')) continue;
      if (!/北京|上海|广州/.test(title)) continue;
      // Exclude dedicated premium target probes (CN2 / 9929 / CMIN2): only
      // return paths toward ordinary Mainland networks (163 / 169 / CMNET) qualify.
      if (/CN2|9929|CMIN2|AS4809|AS9929|AS58807/i.test(title)) continue;

      const rows = b.rows ?? [];
      const asns = [
        ...new Set(
          rows
            .map((r) => (r[2] ?? '').trim().toUpperCase())
            .filter((a) => /^AS\d+$/.test(a)),
        ),
      ];
      const lastRtt = [...rows]
        .reverse()
        .map((r) => parseFloat(r[5] ?? ''))
        .find((n) => Number.isFinite(n) && n > 2);

      const hasUsEuDetour = asns.some((a) => US_EU_TRANSIT_ASNS.has(a));
      const has23764 = asns.includes('AS23764');
      const has4809 = asns.includes('AS4809');

      // Detect unannounced 59.43.*.* CN2 GIA backbone hops (where DFZ ASN is '—'):
      // must enter 59.43.*.* before any 202.97.*.* 163 hop (excluding CN2 GT),
      // traverse >=2 59.43 hops (or carry explicit CN2/CTGNet operator tag),
      // and have no US/EU Tier-1 transit or >directRttCap detour prior to 59.43 entry.
      const idx5943 = rows.findIndex((r) =>
        (r[1] ?? '').trim().startsWith('59.43.'),
      );
      const count5943 =
        idx5943 === -1
          ? 0
          : rows.filter((r) => (r[1] ?? '').trim().startsWith('59.43.')).length;
      const idx20297 = rows.findIndex((r) =>
        (r[1] ?? '').trim().startsWith('202.97.'),
      );
      const hasCn2Gia5943 =
        idx5943 !== -1 &&
        (count5943 >= 2 || /CN2|CTGNet/i.test(rows[idx5943]?.[3] ?? '')) &&
        (idx20297 === -1 || idx5943 < idx20297) &&
        rows.slice(0, idx5943 + 1).every((r) => {
          const hopAsn = (r[2] ?? '').trim().toUpperCase();
          if (US_EU_TRANSIT_ASNS.has(hopAsn)) return false;
          const rtt = parseFloat(r[5] ?? '');
          return !Number.isFinite(rtt) || rtt <= directRttCap;
        });

      const walksCn2 =
        hasCn2Gia5943 ||
        (!hasUsEuDetour &&
          (has4809 || has23764) &&
          (lastRtt === undefined || lastRtt <= directRttCap + 20));

      // Unicom AS9929 (CUII): requires actual AS9929 or 218.105.*.* CUII backbone
      // entry before 219.158.*.* AS4837 (AS10099 -> AS4837 alone is ordinary 4837).
      const idx218105 = rows.findIndex((r) =>
        (r[1] ?? '').trim().startsWith('218.105.'),
      );
      const idx219158 = rows.findIndex((r) =>
        (r[1] ?? '').trim().startsWith('219.158.'),
      );
      const has9929Ip =
        idx218105 !== -1 &&
        (idx219158 === -1 || idx218105 < idx219158) &&
        rows.slice(0, idx218105 + 1).every((r) => {
          const hopAsn = (r[2] ?? '').trim().toUpperCase();
          if (US_EU_TRANSIT_ASNS.has(hopAsn)) return false;
          const rtt = parseFloat(r[5] ?? '');
          return !Number.isFinite(rtt) || rtt <= directRttCap + 15;
        });
      const walks9929 =
        !hasUsEuDetour &&
        (asns.includes('AS9929') || has9929Ip) &&
        (lastRtt === undefined || lastRtt <= directRttCap + 20);

      // Mobile CMIN2 (AS58807)
      const walksCmin2 =
        !hasUsEuDetour &&
        asns.includes('AS58807') &&
        (lastRtt === undefined || lastRtt <= directRttCap + 20);

      std.push({
        asns,
        walksCn2,
        walks9929,
        walksCmin2,
        has23764,
        has4809Or5943: has4809 || hasCn2Gia5943,
        lastRtt,
      });
    }
    return std;
  };

  const hasUsEuTransit = (traces: TraceDigest[]) =>
    traces.length > 0 &&
    traces.filter((t) => t.asns.some((a) => US_EU_TRANSIT_ASNS.has(a)))
      .length >= Math.ceil(traces.length / 2);

  const summarizeCarrier = (
    carrier: 'ct' | 'cu' | 'cm',
    carrierLabel: string,
    std: TraceDigest[],
    directLabel: string,
    intlLabel: string,
  ): CarrierRouteSummary => {
    const premTraces = std.filter(
      (t) => t.walksCn2 || t.walks9929 || t.walksCmin2,
    );
    if (premTraces.length >= 2) {
      const cn2Count = premTraces.filter((t) => t.walksCn2).length;
      const cuiiCount = premTraces.filter((t) => t.walks9929).length;
      const cmin2Count = premTraces.filter((t) => t.walksCmin2).length;
      let routeLabel: string;
      if (cn2Count >= cuiiCount && cn2Count >= cmin2Count) {
        const any23764 = premTraces.some((t) => t.has23764);
        const any4809 = premTraces.some((t) => t.has4809Or5943);
        routeLabel =
          any23764 && any4809
            ? 'CTGNet / CN2 GIA'
            : any23764
              ? 'CTGNet GIA'
              : 'CN2 GIA';
      } else if (cuiiCount >= cmin2Count) {
        routeLabel = 'AS9929';
      } else {
        routeLabel = 'CMIN2';
      }
      return {
        carrier,
        carrierLabel,
        routeLabel,
        tier: 'premium',
      };
    }

    const stdRtt = median(
      std.map((t) => t.lastRtt).filter((n): n is number => n !== undefined),
    );
    if (
      stdRtt !== undefined &&
      stdRtt <= directRttCap &&
      !hasUsEuTransit(std)
    ) {
      return {
        carrier,
        carrierLabel,
        routeLabel: directLabel,
        tier: 'direct',
      };
    }

    return {
      carrier,
      carrierLabel,
      routeLabel: intlLabel,
      tier: 'intl',
    };
  };

  return [
    summarizeCarrier(
      'ct',
      isEn ? 'CT' : '电信',
      parseStandardTraces('电信'),
      isEn ? '163 Direct' : '163 直连',
      isEn ? '163 Intl' : '163 国际/绕路',
    ),
    summarizeCarrier(
      'cu',
      isEn ? 'CU' : '联通',
      parseStandardTraces('联通'),
      isEn ? '4837 Direct' : '4837 直连',
      isEn ? '4837 Intl' : '4837 国际/绕路',
    ),
    summarizeCarrier(
      'cm',
      isEn ? 'CM' : '移动',
      parseStandardTraces('移动'),
      isEn ? 'CMI Direct' : 'CMI 直连',
      isEn ? 'CMI Intl' : 'CMI 国际/绕路',
    ),
  ];
}

/** Split clauses on top-level semicolons only (ignoring semicolons inside parentheses). */
function splitTermsClauses(rawTerms: string | undefined): string[] {
  if (!rawTerms) return [];
  const clauses: string[] = [];
  let depth = 0;
  let start = 0;
  for (let i = 0; i < rawTerms.length; i++) {
    const ch = rawTerms[i];
    if (ch === '(' || ch === '（') depth++;
    else if ((ch === ')' || ch === '）') && depth > 0) depth--;
    else if ((ch === ';' || ch === '；') && depth === 0) {
      const piece = rawTerms.slice(start, i).trim();
      if (piece) clauses.push(piece);
      start = i + 1;
    }
  }
  const tail = rawTerms.slice(start).trim();
  if (tail) clauses.push(tail);
  return clauses;
}

function clauseTopicKey(clause: string): string {
  const lower = clause.toLowerCase();
  if (/优惠码|promo code|coupon/i.test(lower)) return 'coupon';
  if (
    /accepts|支持.*(付款|支付|信用卡|paypal|alipay|支付宝|crypto|usdt)|payment method/i.test(
      lower,
    )
  )
    return 'payment-methods';
  if (/kyc|手机号验证|phone verification/i.test(lower)) return 'kyc';
  if (/25\s*端口|port\s*25|smtp/i.test(lower)) return 'port25';
  if (/bgp\s*session/i.test(lower)) return 'bgp-session';
  if (/自动扣款|auto-charge|自动创建订阅|automatic subscription/i.test(lower))
    return 'auto-charge';
  if (/备份|backup/i.test(lower)) return 'backup';
  if (/流量|metering|decimal|overage|超额/i.test(lower)) return 'metering';
  if (/standard vps.*(no refund|不支持退款)/i.test(lower))
    return 'refund-std-vps';
  if (/退款|退回|不退|refund|money-back|cancellation|withdrawal/i.test(lower))
    return 'refund';
  if (/sla/i.test(lower)) return 'sla';
  return lower.replace(/[^a-z0-9\p{Script=Han}]+/gu, '').slice(0, 28);
}

function extractOfficialLinks(
  posts: CollectionEntry<'posts'>[],
  locale: Locale,
): VendorPolicyLink[] {
  const isEn = locale === 'en';
  const found = new Map<string, VendorPolicyLink>();

  const addIfMatch = (text: string) => {
    const mdLinks = text.matchAll(/\[([^\]]+)\]\((https?:\/\/[^)\s]+)\)/g);
    for (const m of mdLinks) {
      const labelRaw = m[1]?.trim() ?? '';
      const href = m[2]?.trim() ?? '';
      if (
        !href ||
        /aff\.php|\/r\/|pid=\d+|order|立即购买|购买此套餐/i.test(
          `${href} ${labelRaw}`,
        )
      ) {
        continue;
      }
      if (/t\.me\//i.test(href)) {
        found.set('telegram', {
          label: `Telegram ${labelRaw.startsWith('@') ? labelRaw : ''}`.trim(),
          href,
        });
      } else if (/looking-glass|lg\./i.test(`${href} ${labelRaw}`)) {
        found.set('lg', { label: 'Looking Glass', href });
      } else if (/terms|tos|服务条款/i.test(`${href} ${labelRaw}`)) {
        found.set('tos', { label: isEn ? 'ToS' : '服务条款 ToS', href });
      } else if (/acceptable|aup|合理使用/i.test(`${href} ${labelRaw}`)) {
        found.set('aup', { label: 'AUP', href });
      } else if (/sla/i.test(labelRaw)) {
        found.set('sla', { label: 'SLA', href });
      }
    }
  };

  for (const post of posts) {
    if (post.data.en?.buyMarkdown) addIfMatch(post.data.en.buyMarkdown);
    const buySec = findSection(post.data.review, '买');
    for (const b of buySec?.blocks ?? []) {
      if (b.type === 'paragraph' && b.html) {
        const htmlLinks = b.html.matchAll(
          /<a[^>]+href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/gi,
        );
        for (const hm of htmlLinks) {
          const href = hm[1] ?? '';
          const text = (hm[2] ?? '').replace(/<[^>]+>/g, '').trim();
          addIfMatch(`[${text}](${href})`);
        }
      }
    }
  }

  return [...found.values()].slice(0, 4);
}

export function extractVendorCityRow(
  post: CollectionEntry<'posts'>,
  locale: Locale = 'zh',
): VendorCityRow {
  const isEn = locale === 'en';
  const vendor = post.data.vendor;
  const displayVendor = vendorDisplayName(vendor, locale);
  const review = post.data.review;
  const sysTable = tableBlocks(findSection(review, '系统信息'))[0];
  const sysMap = keyValueMap(sysTable);

  const rawCpu =
    sysMap['架构 / 处理器（系统可见）'] ??
    sysMap['架构 / 处理器'] ??
    sysMap['处理器型号'];
  const rawCores =
    sysMap['分配的 vCPU / 进程可用'] ??
    sysMap['插槽 / 核心 / 逻辑 CPU'] ??
    sysMap['拓扑 / 核心与线程'];

  const cpuModel = cleanCpuModel(rawCpu);
  const coreCount = extractCoreCount(rawCores, post.data.reviewType, locale);
  const cpuLabel =
    [coreCount, cpuModel].filter(Boolean).join(' · ') ||
    (isEn ? 'See benchmark' : '见实测正文');

  const sysbenchLabel = extractSysbenchLabel(review);
  const stealLabel = extractStealLabel(review, post.data.reviewType, locale);
  const diskIopsLabel = extractDiskIops(review, locale);
  const priceInfo = extractCompactPrice(post, locale);
  const isResidentialIp = Boolean(post.data.residentialIp);
  const ipInfo = extractIpKind(review, locale, isResidentialIp);
  const autoRoutes = classifyChinaReturnRoutes(post, locale);
  const routes: CarrierRouteSummary[] = post.data.triCarrierPremium
    ? autoRoutes.map((c) =>
        c.tier === 'premium'
          ? c
          : {
              ...c,
              routeLabel: isEn ? 'Premium' : '精品回程',
              tier: 'premium',
            },
      )
    : autoRoutes;
  const netflix = extractUnlockCell(review, 'Netflix', locale);
  const disney = extractUnlockCell(review, 'Disney+', locale);
  const chatgpt = extractOptionalAiUnlockCell(review, 'ChatGPT', locale);

  const location = isEn
    ? (post.data.en?.location ?? post.data.location)
    : post.data.location;
  const city = isEn
    ? (post.data.en?.city ?? post.data.geo?.city ?? location)
    : (post.data.geo?.city ?? location);
  const seriesLabel = extractSeriesLabel(post, vendor, city, location, locale);
  const testedDate = post.data.testedAt?.slice(0, 10) ?? post.data.publishedAt;

  return {
    id: post.data.recordId ?? post.id,
    href: postPath(post, locale),
    vendor,
    displayVendor,
    country: post.data.country ?? '',
    location,
    city,
    seriesLabel,
    reviewType: post.data.reviewType,
    reviewTypeLabel: getReviewTypeLabel(post.data.reviewType, locale),
    testedDate,
    priceLabel: priceInfo.label,
    shortPrice: priceInfo.shortPrice,
    hasExplicitPrice: priceInfo.explicit,
    cpuLabel,
    sysbenchLabel,
    stealLabel,
    diskIopsLabel,
    routes,
    ipKindLabel: ipInfo.ipKindLabel,
    isResidentialIp,
    v4Native: ipInfo.v4Native,
    asnFull: ipInfo.asnFull,
    asnCode: ipInfo.asnCode,
    netflix,
    disney,
    ...(chatgpt ? { chatgpt } : {}),
  };
}

export function buildVendorHubSummary(
  vendor: string,
  posts: CollectionEntry<'posts'>[],
  locale: Locale = 'zh',
): VendorHubSummary {
  const isEn = locale === 'en';
  const displayVendor = vendorDisplayName(vendor, locale);
  const orderedPosts = [...posts].sort((a, b) =>
    comparePostOrder(
      {
        id: a.id,
        pinned: Boolean(a.data.pinned),
        publishedAt: a.data.publishedAt,
        updatedAt: a.data.updatedAt,
        testedAt: a.data.testedAt,
      },
      {
        id: b.id,
        pinned: Boolean(b.data.pinned),
        publishedAt: b.data.publishedAt,
        updatedAt: b.data.updatedAt,
        testedAt: b.data.testedAt,
      },
    ),
  );

  const asns = new Set<string>();
  const asnCodes = new Set<string>();
  const shortPrices: { amount: number; text: string }[] = [];

  const rows: VendorCityRow[] = orderedPosts.map((post) => {
    const row = extractVendorCityRow(post, locale);
    if (row.shortPrice) {
      const numMatch = row.shortPrice.match(/\d+(?:\.\d+)?/);
      if (numMatch) {
        shortPrices.push({
          amount: parseFloat(numMatch[0]),
          text: row.shortPrice,
        });
      }
    }
    if (row.asnFull)
      asns.add(row.asnFull.replace(/（/g, ' (').replace(/）/g, ')'));
    if (row.asnCode) asnCodes.add(row.asnCode);
    return row;
  });

  const typeSet = new Set(orderedPosts.map((p) => p.data.reviewType));
  const hasMixedReviewTypes = typeSet.size > 1;
  const primaryTypeLabel = hasMixedReviewTypes
    ? isEn
      ? 'VPS & Dedicated Server'
      : 'VPS 与独立服务器'
    : getReviewTypeLabel(orderedPosts[0]?.data.reviewType ?? 'vps', locale);

  shortPrices.sort((a, b) => a.amount - b.amount);
  const lowestPriceShort = shortPrices[0]?.text;
  const primaryAsnShort = [...asnCodes][0];

  const hasChinaOptimizedTag = orderedPosts.some((p) =>
    [...(p.data.tags ?? []), ...(p.data.en?.tags ?? [])].some((t) =>
      /三网优化|大陆优化|China Optimized/i.test(t),
    ),
  );
  const hasChinaPremiumRoutes =
    hasChinaOptimizedTag ||
    rows.some((r) => r.routes.some((c) => c.tier === 'premium'));

  const seenTopicKeys = new Set<string>();
  const dedupedClauses: string[] = [];
  for (const post of orderedPosts) {
    const raw = isEn
      ? (post.data.en?.terms ?? post.data.terms)
      : post.data.terms;
    for (const clause of splitTermsClauses(raw)) {
      const key = clauseTopicKey(clause);
      if (key === 'coupon' || seenTopicKeys.has(key)) continue;
      seenTopicKeys.add(key);
      dedupedClauses.push(clause);
    }
  }

  const billingRe =
    /退款|退回|不退|refund|money-back|cancellation|withdrawal|备份|backup|流量|metering|decimal|overage|超额|SLA|初装费|setup fee|试用|trial/i;
  const paymentRe =
    /支持.*(付款|支付|信用卡|PayPal|Alipay|支付宝|Crypto|USDT)|accepts|Credit|PayPal|Alipay|AliPay|Crypto|KYC|手机号验证|phone verification|port 25|25 端口|BGP Session|BGP session|自动扣款|auto-charge/i;

  const billingClauses = dedupedClauses.filter((c) => billingRe.test(c));
  const paymentClauses = dedupedClauses.filter(
    (c) => !billingClauses.includes(c) && paymentRe.test(c),
  );
  const remainingClauses = dedupedClauses.filter(
    (c) => !billingClauses.includes(c) && !paymentClauses.includes(c),
  );

  const joiner = isEn ? '; ' : '；';
  const paymentAndKycLabel =
    [...paymentClauses, ...remainingClauses.slice(0, 1)]
      .slice(0, 3)
      .join(joiner) ||
    (isEn
      ? `See individual ${displayVendor} plan tables below for checkout methods and port policies.`
      : `具体支付渠道与端口规则见下方各篇 ${displayVendor} 实测记录。`);

  const billingAndRefundLabel =
    (billingClauses.length ? billingClauses : remainingClauses)
      .slice(0, 3)
      .join(joiner) ||
    (isEn
      ? `Standard monthly/term billing; refer to each ${displayVendor} benchmark for plan quotas.`
      : `按各机型套餐周期与流量配额计费，详见对应实测正文。`);

  const ipKindsUnique = [...new Set(rows.map((r) => r.ipKindLabel))];
  const asnList = [...asns];
  const asnLabel = asnList.length
    ? `${asnList.join(' / ')} · ${ipKindsUnique.join(' / ')}`
    : ipKindsUnique.join(' / ');

  const coupon = orderedPosts.map((p) => p.data.coupon?.trim()).find(Boolean);
  const postWithPurchase = orderedPosts.find((p) =>
    Boolean(p.data.purchaseUrl),
  );
  const officialLinks = extractOfficialLinks(orderedPosts, locale);

  return {
    rows,
    buying: {
      asnLabel,
      paymentAndKycLabel,
      billingAndRefundLabel,
      coupon,
      purchaseUrl: postWithPurchase?.data.purchaseUrl,
      affiliate: Boolean(postWithPurchase?.data.affiliate),
      officialLinks,
    },
    hasMixedReviewTypes,
    primaryTypeLabel,
    lowestPriceShort,
    primaryAsnShort,
    hasChinaPremiumRoutes,
  };
}
