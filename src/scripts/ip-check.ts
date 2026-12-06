/**
 * Dual-stack visitor IP quality probe (/ip/ and /en/ip/).
 * Solves one-time SHA-256 PoW challenges off the main thread when available,
 * fetches IPv4 and IPv6 /v1/self payloads concurrently, and renders normalized tables.
 */

interface ScoreReport {
  score: number;
  max: number;
  level: 'low' | 'medium' | 'high' | 'very_high';
}

type UsageRaw =
  | 'residential'
  | 'hosting'
  | 'business'
  | 'mobile'
  | 'education'
  | 'government'
  | 'content_delivery'
  | string;

interface SourceData {
  cached?: boolean;
  asn?: number;
  org?: string;
  hostname?: string;
  rir?: string;
  registered_country?: string;
  geo_country?: string;
  city?: string;
  region?: string;
  timezone?: string;
  asn_usage?: UsageRaw;
  company_usage?: UsageRaw;
  score?: ScoreReport;
  flags?: Partial<
    Record<
      'proxy' | 'vpn' | 'tor' | 'datacenter' | 'abuser' | 'robot' | 'bogon',
      boolean
    >
  >;
  metadata?: Record<string, unknown>;
}

interface SelfPayload {
  version: number;
  ip: string;
  family: 'ipv4' | 'ipv6';
  sources: Record<string, SourceData>;
  degraded?: Record<string, string>;
}

interface ChallengePayload {
  enabled?: boolean;
  challenge_id: string;
  prefix: string;
  difficulty_bits: number;
  min_wait_ms?: number;
}

type StackKey = 'v4' | 'v6';

interface StackState {
  status: 'loading' | 'ready' | 'unreachable' | 'rate_limited' | 'error';
  data?: SelfPayload;
  elapsedMs?: number;
  retryAfterSecs?: number;
  errorMessage?: string;
}

const CURATED_DNSBL_ZONES: ReadonlyArray<{
  zone: string;
  v4: boolean;
  v6: boolean;
}> = [
  { zone: 'zen.spamhaus.org', v4: true, v6: true },
  { zone: 'bl.spamcop.net', v4: true, v6: false },
  { zone: 'b.barracudacentral.org', v4: true, v6: false },
  { zone: 'dnsbl.sorbs.net', v4: true, v6: false },
  { zone: 'psbl.surriel.com', v4: true, v6: false },
  { zone: 'dnsbl-1.uceprotect.net', v4: true, v6: false },
  { zone: 'dnsbl-2.uceprotect.net', v4: true, v6: false },
  { zone: 'dnsbl-3.uceprotect.net', v4: true, v6: false },
  { zone: 'bl.0spam.org', v4: true, v6: false },
  { zone: 'rbl.0spam.org', v4: true, v6: false },
  { zone: 'db.wpbl.info', v4: true, v6: false },
  { zone: 'ix.dnsbl.manitu.net', v4: true, v6: false },
  { zone: 'dnsbl.dronebl.org', v4: true, v6: true },
  { zone: 'bl.blocklist.de', v4: true, v6: true },
  { zone: 'all.s5h.net', v4: true, v6: true },
  { zone: 'rbl.interserver.net', v4: true, v6: false },
  { zone: 'bl.mailspike.net', v4: true, v6: false },
  { zone: 'z.mailspike.net', v4: true, v6: false },
  { zone: 'bl.spameatingmonkey.net', v4: true, v6: false },
  { zone: 'backscatter.spameatingmonkey.net', v4: true, v6: false },
  { zone: 'bl.ipv6.spameatingmonkey.net', v4: false, v6: true },
  { zone: 'Korea.services.net', v4: true, v6: false },
  { zone: 'noptr.spamrats.com', v4: true, v6: false },
  { zone: 'dyna.spamrats.com', v4: true, v6: false },
  { zone: 'spam.spamrats.com', v4: true, v6: false },
];

const GEO_SOURCES: ReadonlyArray<{ id: string; label: string }> = [
  { id: 'ripestat', label: 'RIPEstat' },
  { id: 'rdap', label: 'RDAP' },
  { id: 'maxmind', label: 'MaxMind GeoIP2' },
  { id: 'ipinfo', label: 'IPinfo' },
  { id: 'ipinfo_lite', label: 'IPinfo Lite' },
  { id: 'ipapi_is', label: 'ipapi.is' },
  { id: 'ipregistry', label: 'ipregistry' },
  { id: 'ip2location', label: 'IP2Location' },
  { id: 'dbip', label: 'DB-IP' },
  { id: 'dbip_lite', label: 'DB-IP Lite' },
  { id: 'iplocate', label: 'IPLocate' },
  { id: 'ipwhois', label: 'IPWHOIS' },
  { id: 'ipdata', label: 'ipdata.co' },
  { id: 'cloudflare', label: 'Cloudflare' },
];

const RISK_SOURCES: ReadonlyArray<{ id: string; label: string }> = [
  { id: 'scamalytics', label: 'Scamalytics' },
  { id: 'ipqs', label: 'IPQualityScore' },
  { id: 'abuseipdb', label: 'AbuseIPDB' },
  { id: 'ipapi_is', label: 'ipapi.is' },
  { id: 'proxycheck', label: 'ProxyCheck.io' },
  { id: 'iphub', label: 'IPHub' },
  { id: 'vpnapi', label: 'vpnapi.io' },
  { id: 'getipintel', label: 'GetIPIntel' },
  { id: 'crowdsec', label: 'CrowdSec CTI' },
  { id: 'greynoise', label: 'GreyNoise' },
  { id: 'ipdata', label: 'ipdata.co' },
  { id: 'ip2proxy', label: 'IP2Proxy LITE' },
  { id: 'cidr_feeds', label: 'CIDR Blocklists' },
];

const POW_WORKER_CODE = `
self.onmessage = async (ev) => {
  const { prefix, difficultyBits } = ev.data;
  if (!difficultyBits || difficultyBits <= 0) {
    self.postMessage({ nonce: "0" });
    return;
  }
  const enc = new TextEncoder();
  const fullBytes = Math.floor(difficultyBits / 8);
  const remBits = difficultyBits % 8;
  const remMask = remBits > 0 ? (0xff << (8 - remBits)) & 0xff : 0;
  for (let i = 0; i < 0x7fffffff; i++) {
    const buf = await crypto.subtle.digest("SHA-256", enc.encode(prefix + ":" + i));
    const arr = new Uint8Array(buf);
    let ok = true;
    for (let b = 0; b < fullBytes; b++) {
      if (arr[b] !== 0) { ok = false; break; }
    }
    if (ok && remBits > 0 && (arr[fullBytes] & remMask) !== 0) {
      ok = false;
    }
    if (ok) {
      self.postMessage({ nonce: String(i) });
      return;
    }
  }
  self.postMessage({ nonce: "0" });
};
`;

function esc(raw: unknown): string {
  return String(raw ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/** Normalizes any usage classification into uniform UPPERCASE or `-`. */
function normalizeUsageUpper(raw: UsageRaw | undefined | null): string {
  if (!raw) return '-';
  const lower = String(raw).trim().toLowerCase();
  if (!lower || lower === '-') return '-';
  switch (lower) {
    case 'residential':
    case 'isp':
    case 'isp/mob':
    case 'fixed line isp':
    case 'consumer':
      return 'ISP';
    case 'hosting':
    case 'datacenter':
    case 'data center':
    case 'dch':
    case 'web hosting':
      return 'HOSTING';
    case 'business':
    case 'commercial':
    case 'com':
    case 'org':
    case 'corporate':
      return 'BUSINESS';
    case 'mobile':
    case 'mob':
    case 'cellular':
      return 'MOBILE';
    case 'education':
    case 'edu':
      return 'EDUCATION';
    case 'government':
    case 'gov':
    case 'military':
      return 'GOVERNMENT';
    case 'content_delivery':
    case 'cdn':
    case 'anycast':
      return 'CDN';
    default:
      return lower.toUpperCase();
  }
}

function usageFriendlyPill(
  upper: string,
  isEn: boolean,
): { tone: string; text: string } {
  if (upper === '-') return { tone: 'ip-pill-neutral', text: '-' };
  if (upper === 'ISP' || upper === 'MOBILE') {
    const suffix =
      upper === 'ISP'
        ? isEn
          ? 'ISP (Residential)'
          : 'ISP 家宽'
        : isEn
          ? 'MOBILE'
          : 'MOBILE 移动网络';
    return { tone: 'ip-pill-ok', text: suffix };
  }
  if (upper === 'HOSTING' || upper === 'CDN') {
    const suffix =
      upper === 'HOSTING'
        ? isEn
          ? 'HOSTING (Datacenter)'
          : 'HOSTING 机房'
        : 'CDN';
    return { tone: 'ip-pill-warn', text: suffix };
  }
  return { tone: 'ip-pill-blue', text: upper };
}

function maskIpAddress(ip: string): string {
  if (!ip || ip === '-') return '-';
  if (ip.includes(':')) {
    const parts = ip.split(':').filter((p) => p.length > 0);
    if (parts.length >= 2) return `${parts[0]}:${parts[1]}:*`;
    return `${parts[0] ?? ''}:*`;
  }
  const octets = ip.split('.');
  if (octets.length === 4) return `${octets[0]}.${octets[1]}.*.*`;
  return ip;
}

function maskHostname(host: string): string {
  return host
    .replace(/\b\d{1,3}(?:[-.]\d{1,3}){2,3}\b/g, '*.*')
    .replace(/\b[0-9a-f]{4}(?::[0-9a-f]{1,4}){2,}\b/gi, '*:*');
}

async function solvePowMainThread(
  prefix: string,
  difficultyBits: number,
): Promise<string> {
  if (!difficultyBits || difficultyBits <= 0) return '0';
  const enc = new TextEncoder();
  const fullBytes = Math.floor(difficultyBits / 8);
  const remBits = difficultyBits % 8;
  const remMask = remBits > 0 ? (0xff << (8 - remBits)) & 0xff : 0;
  for (let i = 0; i < 0x7fffffff; i++) {
    const buf = await crypto.subtle.digest(
      'SHA-256',
      enc.encode(`${prefix}:${i}`),
    );
    const arr = new Uint8Array(buf);
    let ok = true;
    for (let b = 0; b < fullBytes; b++) {
      if (arr[b] !== 0) {
        ok = false;
        break;
      }
    }
    if (ok && remBits > 0 && (arr[fullBytes] & remMask) !== 0) {
      ok = false;
    }
    if (ok) return String(i);
    if (i > 0 && i % 1500 === 0) {
      await new Promise((r) => setTimeout(r, 0));
    }
  }
  return '0';
}

async function solvePow(
  prefix: string,
  difficultyBits: number,
): Promise<string> {
  if (!difficultyBits || difficultyBits <= 0) return '0';
  if (typeof Worker !== 'undefined' && typeof Blob !== 'undefined') {
    let url = '';
    try {
      const blob = new Blob([POW_WORKER_CODE], {
        type: 'application/javascript',
      });
      url = URL.createObjectURL(blob);
      return await new Promise<string>((resolve, reject) => {
        const worker = new Worker(url);
        worker.onmessage = (ev: MessageEvent<{ nonce: string }>) => {
          worker.terminate();
          URL.revokeObjectURL(url);
          resolve(ev.data.nonce);
        };
        worker.onerror = (err) => {
          worker.terminate();
          URL.revokeObjectURL(url);
          reject(err);
        };
        worker.postMessage({ prefix, difficultyBits });
      });
    } catch {
      if (url) URL.revokeObjectURL(url);
    }
  }
  return solvePowMainThread(prefix, difficultyBits);
}

async function fetchWithTimeout(
  url: string,
  init: RequestInit,
  timeoutMs: number,
): Promise<Response> {
  const ctrl = new AbortController();
  const timer = window.setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    return await fetch(url, { ...init, signal: ctrl.signal });
  } finally {
    window.clearTimeout(timer);
  }
}

async function probeEndpoint(baseUrl: string): Promise<StackState> {
  const t0 = performance.now();
  try {
    const chRes = await fetchWithTimeout(
      `${baseUrl}/v1/challenge`,
      { method: 'GET', credentials: 'omit', cache: 'no-store' },
      5500,
    );
    if (chRes.status === 429) {
      const retry = Number(chRes.headers.get('Retry-After') || '30');
      return { status: 'rate_limited', retryAfterSecs: retry };
    }
    if (!chRes.ok) {
      return { status: 'error', errorMessage: `HTTP ${chRes.status}` };
    }
    const ch = (await chRes.json()) as ChallengePayload;
    const challengeStarted = performance.now();
    let headers: Record<string, string> = {};
    if (ch.enabled !== false && ch.challenge_id) {
      const nonce = await solvePow(ch.prefix, ch.difficulty_bits);
      const waitRemain =
        (ch.min_wait_ms ?? 0) - (performance.now() - challengeStarted);
      if (waitRemain > 5) {
        await new Promise((r) => setTimeout(r, waitRemain));
      }
      headers = {
        'X-PoW-Challenge': ch.challenge_id,
        'X-PoW-Nonce': nonce,
      };
    }

    const selfRes = await fetchWithTimeout(
      `${baseUrl}/v1/self`,
      {
        method: 'GET',
        headers,
        credentials: 'omit',
        cache: 'no-store',
      },
      26000,
    );
    if (selfRes.status === 429) {
      const retry = Number(selfRes.headers.get('Retry-After') || '30');
      return { status: 'rate_limited', retryAfterSecs: retry };
    }
    if (!selfRes.ok) {
      return { status: 'error', errorMessage: `HTTP ${selfRes.status}` };
    }
    const payload = (await selfRes.json()) as SelfPayload;
    return {
      status: 'ready',
      data: payload,
      elapsedMs: Math.round(performance.now() - t0),
    };
  } catch {
    return { status: 'unreachable' };
  }
}

function initIpCheckPage(): void {
  const root = document.querySelector<HTMLElement>('[data-ip-check-root]');
  if (!root) return;

  const isEn = root.dataset.locale === 'en';
  const v4Url = root.dataset.v4Endpoint || 'https://v4.ip.lowendaff.com';
  const v6Url = root.dataset.v6Endpoint || 'https://v6.ip.lowendaff.com';
  const regionNames = new Intl.DisplayNames([isEn ? 'en' : 'zh-CN'], {
    type: 'region',
  });

  const countryName = (cc: string | undefined): string => {
    if (!cc || cc.length !== 2) return '';
    const upper = cc.toUpperCase();
    try {
      return regionNames.of(upper) || upper;
    } catch {
      return upper;
    }
  };

  let activeStack: StackKey = 'v4';
  let masked = false;
  let riskFilter: 'all' | 'flagged' = 'all';
  let runSeq = 0;

  const states: Record<StackKey, StackState> = {
    v4: { status: 'loading' },
    v6: { status: 'loading' },
  };

  const maskBtn = root.querySelector<HTMLButtonElement>(
    '[data-ip-mask-toggle]',
  )!;
  const maskLabel = root.querySelector<HTMLElement>('[data-ip-mask-label]')!;
  const copyReportBtn = root.querySelector<HTMLButtonElement>(
    '[data-ip-copy-report]',
  )!;
  const copyReportLabel = root.querySelector<HTMLElement>(
    '[data-ip-copy-report-label]',
  )!;
  const retestBtn = root.querySelector<HTMLButtonElement>('[data-ip-retest]')!;
  const copyAddrBtn = root.querySelector<HTMLButtonElement>(
    '[data-ip-copy-addr]',
  )!;
  const copyAddrLabel = root.querySelector<HTMLElement>(
    '[data-ip-copy-addr-label]',
  )!;

  const banner = root.querySelector<HTMLElement>('[data-ip-banner]')!;
  const bannerText = root.querySelector<HTMLElement>('[data-ip-banner-text]')!;
  const probeMeta = root.querySelector<HTMLElement>('[data-ip-probe-meta]')!;
  const contentWrap = root.querySelector<HTMLElement>(
    '[data-ip-content-wrap]',
  )!;
  const emptyBox = root.querySelector<HTMLElement>('[data-ip-empty-box]')!;
  const emptyTitle = root.querySelector<HTMLElement>('[data-ip-empty-title]')!;
  const emptyDesc = root.querySelector<HTMLElement>('[data-ip-empty-desc]')!;

  const heroAddr = root.querySelector<HTMLElement>('[data-ip-hero-addr]')!;
  const countryPill = root.querySelector<HTMLElement>(
    '[data-ip-country-pill]',
  )!;
  const verdictPill = root.querySelector<HTMLElement>(
    '[data-ip-verdict-pill]',
  )!;
  const sublineEl = root.querySelector<HTMLElement>('[data-ip-subline]')!;

  const propAsn = root.querySelector<HTMLElement>('[data-ip-prop-asn]')!;
  const propAsnNote = root.querySelector<HTMLElement>(
    '[data-ip-prop-asn-note]',
  )!;
  const propIspRows = root.querySelector<HTMLElement>(
    '[data-ip-prop-isp-rows]',
  )!;
  const propIspNote = root.querySelector<HTMLElement>(
    '[data-ip-prop-isp-note]',
  )!;
  const propNative = root.querySelector<HTMLElement>('[data-ip-prop-native]')!;
  const propNativeNote = root.querySelector<HTMLElement>(
    '[data-ip-prop-native-note]',
  )!;
  const propRiskRange = root.querySelector<HTMLElement>(
    '[data-ip-prop-risk-range]',
  )!;
  const propRiskTags = root.querySelector<HTMLElement>(
    '[data-ip-prop-risk-tags]',
  )!;
  const propRiskNote = root.querySelector<HTMLElement>(
    '[data-ip-prop-risk-note]',
  )!;

  const geoConsensus = root.querySelector<HTMLElement>(
    '[data-ip-geo-consensus]',
  )!;
  const geoTbody = root.querySelector<HTMLElement>('[data-ip-geo-tbody]')!;
  const riskTbody = root.querySelector<HTMLElement>('[data-ip-risk-tbody]')!;
  const filterAllLabel = root.querySelector<HTMLElement>(
    '[data-ip-filter-all-label]',
  )!;
  const filterFlaggedLabel = root.querySelector<HTMLElement>(
    '[data-ip-filter-flagged-label]',
  )!;

  const shodanBadge = root.querySelector<HTMLElement>(
    '[data-ip-shodan-badge]',
  )!;
  const shodanKv = root.querySelector<HTMLElement>('[data-ip-shodan-kv]')!;
  const dnsblBadge = root.querySelector<HTMLElement>('[data-ip-dnsbl-badge]')!;
  const dnsblGrid = root.querySelector<HTMLElement>('[data-ip-dnsbl-grid]')!;

  function deriveSummary(payload: SelfPayload) {
    const s = payload.sources || {};
    const primaryOrder = [
      'ripestat',
      'ipapi_is',
      'ipinfo',
      'maxmind',
      'ipregistry',
      'rdap',
      'dbip',
      'ip2location',
      'ipinfo_lite',
      'dbip_lite',
    ];
    let asn: number | undefined;
    let org: string | undefined;
    let hostname: string | undefined;
    for (const id of primaryOrder) {
      const rec = s[id];
      if (!rec) continue;
      if (!asn && rec.asn) asn = rec.asn;
      if (!org && rec.org) org = rec.org;
      if (!hostname && rec.hostname) hostname = rec.hostname;
    }
    if (!hostname && s.shodan_internetdb?.hostname) {
      hostname = s.shodan_internetdb.hostname;
    }

    const bgpPrefix =
      typeof s.ripestat?.metadata?.bgp_prefix === 'string'
        ? s.ripestat.metadata.bgp_prefix
        : undefined;
    const rirName = s.ripestat?.rir || s.rdap?.rir;

    // Consensus GeoIP country
    const geoVotes = new Map<string, number>();
    let bestCity = '';
    let bestRegion = '';
    for (const { id } of GEO_SOURCES) {
      if (id === 'ripestat' || id === 'rdap') continue;
      if (id === 'ipinfo_lite' && s.ipinfo) continue;
      if (id === 'dbip_lite' && s.dbip) continue;
      const cc = s[id]?.geo_country?.toUpperCase();
      if (cc && cc.length === 2) {
        geoVotes.set(cc, (geoVotes.get(cc) || 0) + 1);
        if (!bestCity && s[id]?.city) bestCity = s[id].city!;
        if (!bestRegion && s[id]?.region) bestRegion = s[id].region!;
      }
    }
    const sortedVotes = [...geoVotes.entries()].sort((a, b) => b[1] - a[1]);
    const topGeoCountry = sortedVotes[0]?.[0];
    const totalGeoVoters = sortedVotes.reduce((acc, [, n]) => acc + n, 0);
    const topGeoCount = sortedVotes[0]?.[1] || 0;

    // RIR top-level allocation country
    const rirCountry = (
      s.ripestat?.registered_country ||
      s.rdap?.registered_country ||
      s.maxmind?.registered_country
    )?.toUpperCase();

    // Dual-ISP usage
    const asnUsage = normalizeUsageUpper(
      s.ipapi_is?.asn_usage ||
        s.ipinfo?.asn_usage ||
        s.ipregistry?.asn_usage ||
        s.ip2location?.asn_usage ||
        s.ipdata?.asn_usage ||
        s.abuseipdb?.asn_usage,
    );
    const companyUsage = normalizeUsageUpper(
      s.ipapi_is?.company_usage ||
        s.ipinfo?.company_usage ||
        s.ipregistry?.company_usage,
    );

    // Scores & aggregated boolean flags
    const scores: number[] = [];
    const flagHits: Record<string, number> = {
      proxy: 0,
      vpn: 0,
      tor: 0,
      datacenter: 0,
      abuser: 0,
    };
    for (const { id } of RISK_SOURCES) {
      const rec = s[id];
      if (!rec) continue;
      if (rec.score && rec.score.max > 0) {
        scores.push(Math.round((rec.score.score / rec.score.max) * 100));
      }
      for (const k of Object.keys(flagHits)) {
        if (rec.flags?.[k as keyof NonNullable<SourceData['flags']>] === true) {
          flagHits[k] += 1;
        }
      }
    }

    const isNativeMatch = Boolean(
      rirCountry && topGeoCountry && rirCountry === topGeoCountry,
    );
    const isBroadcast = Boolean(
      rirCountry && topGeoCountry && rirCountry !== topGeoCountry,
    );

    return {
      asn,
      org,
      hostname,
      bgpPrefix,
      rirName,
      rirCountry,
      topGeoCountry,
      topGeoCount,
      totalGeoVoters,
      sortedVotes,
      bestCity,
      bestRegion,
      asnUsage,
      companyUsage,
      scores,
      flagHits,
      isNativeMatch,
      isBroadcast,
    };
  }

  function renderTabsAndMeta(): void {
    (['v4', 'v6'] as const).forEach((key) => {
      const tab = root!.querySelector<HTMLButtonElement>(
        `[data-ip-stack-tab="${key}"]`,
      )!;
      const dot = root!.querySelector<HTMLElement>(`[data-ip-dot="${key}"]`)!;
      const chip = root!.querySelector<HTMLElement>(
        `[data-ip-tab-chip="${key}"]`,
      )!;
      const st = states[key];

      tab.setAttribute('aria-selected', String(activeStack === key));
      dot.className = 'ip-status-dot';
      if (st.status === 'loading') {
        dot.classList.add('ip-dot-loading');
        chip.textContent = isEn ? 'Checking…' : '检测中…';
      } else if (st.status === 'ready' && st.data) {
        dot.classList.add('ip-dot-ok');
        chip.textContent = masked ? maskIpAddress(st.data.ip) : st.data.ip;
      } else if (st.status === 'rate_limited') {
        dot.classList.add('ip-dot-warn');
        chip.textContent = isEn ? 'Rate limited' : '请求过快';
      } else {
        chip.textContent = isEn ? 'Not connected' : '未连接';
      }
    });

    const cur = states[activeStack];
    if (cur.status === 'ready' && cur.data) {
      const count = Object.keys(cur.data.sources || {}).length;
      probeMeta.textContent = isEn
        ? `${count} databases returned · ${cur.elapsedMs ?? 0} ms`
        : `已返回 ${count} 家数据库 · 耗时 ${cur.elapsedMs ?? 0} ms`;
    } else if (cur.status === 'loading') {
      probeMeta.textContent = isEn ? 'Probing exit IP…' : '正在连接测试节点…';
    } else {
      probeMeta.textContent = isEn ? 'Unavailable' : '未连接';
    }

    const anyReady =
      states.v4.status === 'ready' || states.v6.status === 'ready';
    copyReportBtn.disabled = !anyReady;
  }

  function renderActiveStack(): void {
    renderTabsAndMeta();
    const panel = root!.querySelector<HTMLElement>('#ip-stack-panel')!;
    panel.setAttribute(
      'aria-labelledby',
      activeStack === 'v4' ? 'ip-tab-v4' : 'ip-tab-v6',
    );

    const st = states[activeStack];

    if (st.status === 'loading') {
      banner.hidden = false;
      banner.className = 'ip-state-banner ip-banner-info';
      bannerText.textContent = isEn
        ? 'Verifying request locally, loading results…'
        : '正在本地完成防刷校验，马上加载检测结果…';
      contentWrap.hidden = false;
      emptyBox.hidden = true;
      return;
    }

    if (st.status !== 'ready' || !st.data) {
      banner.hidden = true;
      contentWrap.hidden = true;
      emptyBox.hidden = false;
      if (st.status === 'rate_limited') {
        emptyTitle.textContent = isEn
          ? 'Too Many Requests'
          : '短时间内检测次数过多';
        emptyDesc.textContent = isEn
          ? `Rate limit reached. Please wait ${st.retryAfterSecs ?? 30} seconds and click Retest.`
          : `触发频率限制，请等待 ${st.retryAfterSecs ?? 30} 秒后再点「重新检测」。`;
      } else if (activeStack === 'v6' && states.v4.status === 'ready') {
        emptyTitle.textContent = isEn
          ? 'No IPv6 Connectivity Detected'
          : '未检测到 IPv6 连接';
        emptyDesc.textContent = isEn
          ? `Could not reach the IPv6-only test endpoint (${v6Url}). Your current network or proxy route is IPv4-only.`
          : `无法连接纯 IPv6 测试节点（${v6Url}），当前本地网络或代理分流规则仅走 IPv4。`;
      } else if (activeStack === 'v4' && states.v6.status === 'ready') {
        emptyTitle.textContent = isEn
          ? 'No IPv4 Connectivity Detected'
          : '未检测到 IPv4 连接';
        emptyDesc.textContent = isEn
          ? `Could not reach the IPv4-only test endpoint (${v4Url}). Your current network is IPv6-only.`
          : `无法连接纯 IPv4 测试节点（${v4Url}），当前网络仅走 IPv6。`;
      } else {
        emptyTitle.textContent = isEn
          ? 'Could Not Reach Test Gateway'
          : '暂时无法连接检测节点';
        emptyDesc.textContent = isEn
          ? 'Check your network or proxy settings and click Retest to try again.'
          : '请检查当前网络连接或代理规则，稍后点击右上角「重新检测」重试。';
      }
      geoConsensus.hidden = true;
      geoTbody.innerHTML = `<tr><td colspan="5" class="data-missing">-</td></tr>`;
      riskTbody.innerHTML = `<tr><td colspan="7" class="data-missing">-</td></tr>`;
      shodanBadge.textContent = '-';
      shodanKv.innerHTML = `<div class="ip-kv-row"><span class="ip-kv-key">${isEn ? 'Open Ports' : '开放端口'}</span><span class="ip-kv-val mono">-</span></div>`;
      dnsblBadge.textContent = '-';
      dnsblGrid.innerHTML = '';
      return;
    }

    contentWrap.hidden = false;
    emptyBox.hidden = true;

    const payload = st.data;
    const degraded = payload.degraded || {};
    const hasBudgetSkip = Object.values(degraded).includes('budget_exceeded');
    if (hasBudgetSkip) {
      banner.hidden = false;
      banner.className = 'ip-state-banner ip-banner-warn';
      bannerText.textContent = isEn
        ? 'Uncached paid databases were temporarily skipped due to high query volume from this ASN; RIR records, offline databases, and cached results are shown below.'
        : '当前网段短时间内新查询较多，未命中缓存的付费库已暂时跳过；RIR 分配记录、离线库与已缓存结果照常显示。';
    } else {
      banner.hidden = true;
    }

    const sum = deriveSummary(payload);
    const shownIp = masked ? maskIpAddress(payload.ip) : payload.ip;
    heroAddr.textContent = shownIp;
    copyAddrBtn.hidden = false;

    // Country pill
    if (sum.topGeoCountry) {
      const locParts = [
        sum.topGeoCountry,
        countryName(sum.topGeoCountry),
        sum.bestRegion,
        sum.bestCity,
      ].filter(Boolean);
      const divergent = sum.sortedVotes.length > 1;
      countryPill.className = `ip-pill ${divergent ? 'ip-pill-warn' : 'ip-pill-blue'}`;
      countryPill.textContent = locParts.join(' · ');
    } else {
      countryPill.className = 'ip-pill ip-pill-neutral';
      countryPill.textContent = '-';
    }

    // Verdict pill
    verdictPill.hidden = false;
    const dualIsp =
      sum.asnUsage === 'ISP' &&
      (sum.companyUsage === 'ISP' || sum.companyUsage === '-');
    if (sum.isBroadcast) {
      verdictPill.className = 'ip-pill ip-pill-warn';
      verdictPill.textContent = isEn
        ? `Broadcast IP (${sum.rirCountry} -> ${sum.topGeoCountry})`
        : `广播 IP（注册国 ${sum.rirCountry} → 定位 ${sum.topGeoCountry}）`;
    } else if (dualIsp && sum.isNativeMatch) {
      verdictPill.className = 'ip-pill ip-pill-ok';
      verdictPill.textContent = isEn
        ? 'Dual-ISP Residential · RIR Matches GeoIP'
        : '双 ISP 家宽 · RIR 与定位一致';
    } else if (sum.isNativeMatch) {
      verdictPill.className = 'ip-pill ip-pill-ok';
      verdictPill.textContent = isEn
        ? `RIR Matches GeoIP (${sum.rirCountry})`
        : `RIR 与定位一致（${sum.rirCountry}）`;
    } else {
      verdictPill.className = 'ip-pill ip-pill-neutral';
      verdictPill.textContent =
        sum.asnUsage !== '-' ? sum.asnUsage : payload.family.toUpperCase();
    }

    // Subline
    const subParts: string[] = [];
    if (sum.asn) {
      subParts.push(`AS${sum.asn}${sum.org ? ` · ${sum.org}` : ''}`);
    } else if (sum.org) {
      subParts.push(sum.org);
    }
    if (sum.bgpPrefix) {
      subParts.push(isEn ? `Prefix ${sum.bgpPrefix}` : `网段 ${sum.bgpPrefix}`);
    }
    if (sum.hostname) {
      const shownHost = masked ? maskHostname(sum.hostname) : sum.hostname;
      subParts.push(`PTR ${shownHost}`);
    }
    sublineEl.innerHTML = subParts
      .map((item) => `<span>${esc(item)}</span>`)
      .join('');

    // Prop 1: ASN & Prefix
    propAsn.textContent = sum.asn
      ? `AS${sum.asn}${sum.rirName ? ` · ${sum.rirName}` : ''}`
      : '-';
    propAsnNote.textContent = sum.org
      ? `${sum.org}${sum.bgpPrefix ? ` (${sum.bgpPrefix})` : ''}`
      : isEn
        ? 'No autonomous system holder returned.'
        : '未查到自治系统持有人名称。';

    // Prop 2: ISP vs Datacenter
    const asnPill = usageFriendlyPill(sum.asnUsage, isEn);
    const compPill = usageFriendlyPill(sum.companyUsage, isEn);
    propIspRows.innerHTML = `
      <div class="ip-dual-isp-row">
        <span class="ip-dual-isp-key">${isEn ? 'ASN Type' : 'ASN 归属'}</span>
        <span class="ip-pill ${asnPill.tone} mono">${esc(asnPill.text)}</span>
      </div>
      <div class="ip-dual-isp-row">
        <span class="ip-dual-isp-key">${isEn ? 'Block Holder' : '网段持有人'}</span>
        <span class="ip-pill ${compPill.tone} mono">${esc(compPill.text)}</span>
      </div>
    `;
    if (sum.asnUsage === 'ISP' && sum.companyUsage === 'ISP') {
      propIspNote.textContent = isEn
        ? 'Both routing ASN and block holder belong to a broadband ISP.'
        : '宣告 ASN 与网段持有人均为宽带运营商，属双 ISP 家宽。';
    } else if (sum.asnUsage === 'HOSTING' || sum.companyUsage === 'HOSTING') {
      propIspNote.textContent = isEn
        ? 'Classified as datacenter or IP-leasing range.'
        : '标记为机房或 IP 租赁网段，部分流媒体与网站会按机房出口对待。';
    } else {
      propIspNote.textContent = '';
    }

    // Prop 3: Native vs Broadcast
    if (sum.isBroadcast) {
      propNative.innerHTML = `<span class="ip-pill ip-pill-warn">${esc(
        isEn
          ? `Broadcast (${sum.rirCountry} -> ${sum.topGeoCountry})`
          : `广播 IP（注册国 ${sum.rirCountry} → 定位 ${sum.topGeoCountry}）`,
      )}</span>`;
      propNativeNote.textContent = isEn
        ? `RIR top-level allocation is ${sum.rirCountry}, while most GeoIP databases localize to ${sum.topGeoCountry}.`
        : `RIR 顶层分配记录为 ${sum.rirCountry}，主流定位库显示在 ${sum.topGeoCountry}。`;
    } else if (sum.isNativeMatch) {
      propNative.innerHTML = `<span class="ip-pill ip-pill-ok">${esc(
        isEn
          ? `RIR & GeoIP Both ${sum.rirCountry}`
          : `RIR 顶层与定位均为 ${sum.rirCountry}`,
      )}</span>`;
      propNativeNote.textContent = isEn
        ? `RIR top-level allocation matches GeoIP consensus (${sum.topGeoCount}/${sum.totalGeoVoters}); verify physical location with latency.`
        : `RIR 顶层分配国与 ${sum.topGeoCount}/${sum.totalGeoVoters} 家定位库一致；实际物理机房仍需结合延迟判断。`;
    } else {
      propNative.innerHTML = `<span class="ip-pill ip-pill-neutral">${esc(
        sum.topGeoCountry || sum.rirCountry || '-',
      )}</span>`;
      propNativeNote.textContent = '';
    }

    // Prop 4: Fraud score & flags
    if (sum.scores.length > 0) {
      const minS = Math.min(...sum.scores);
      const maxS = Math.max(...sum.scores);
      propRiskRange.textContent =
        minS === maxS ? `${minS} / 100` : `${minS}–${maxS} / 100`;
    } else {
      propRiskRange.textContent = '-';
    }

    const tagSpecs: Array<[string, string, string]> = [
      ['proxy', 'Proxy', '代理'],
      ['vpn', 'VPN', 'VPN'],
      ['tor', 'Tor', 'Tor'],
      ['datacenter', 'DC', '机房'],
      ['abuser', 'Abuse', '滥用'],
    ];
    propRiskTags.innerHTML = tagSpecs
      .map(([key, enLbl, zhLbl]) => {
        const hits = sum.flagHits[key] || 0;
        const hit = hits > 0;
        const tone = hit
          ? key === 'datacenter'
            ? 'ip-pill-warn'
            : 'ip-pill-danger'
          : 'ip-pill-ok';
        const word = isEn
          ? `${enLbl} ${hit ? `Yes (${hits})` : 'No'}`
          : `${zhLbl} ${hit ? `是 (${hits})` : '否'}`;
        return `<span class="ip-pill ${tone}">${esc(word)}</span>`;
      })
      .join('');

    const gnMeta = payload.sources.greynoise?.metadata;
    if (gnMeta?.noise === true) {
      propRiskNote.textContent = isEn
        ? 'Mass-scanning activity recorded on GreyNoise.'
        : 'GreyNoise 近期检出全网端口扫描记录。';
    } else if (gnMeta?.riot === true) {
      propRiskNote.textContent = isEn
        ? 'Listed in GreyNoise RIOT common public services.'
        : 'GreyNoise 归入 RIOT 常见公共服务库。';
    } else if (payload.sources.greynoise) {
      propRiskNote.textContent = isEn
        ? 'No mass-scanning activity recorded on GreyNoise.'
        : 'GreyNoise 未见扫描记录。';
    } else {
      propRiskNote.textContent = '';
    }

    // Section 1: 5-Column Geolocation & RIR Table
    if (sum.totalGeoVoters > 0) {
      geoConsensus.hidden = false;
      if (sum.sortedVotes.length === 1) {
        geoConsensus.className = 'ip-pill ip-pill-neutral mono';
        geoConsensus.textContent = isEn
          ? `${sum.totalGeoVoters}/${sum.totalGeoVoters} GeoIP agree: ${sum.topGeoCountry}`
          : `${sum.totalGeoVoters} 家定位一致：${sum.topGeoCountry}`;
      } else {
        geoConsensus.className = 'ip-pill ip-pill-warn mono';
        const summaryStr = sum.sortedVotes
          .map(([cc, cnt]) => `${cnt} ${cc}`)
          .join(' · ');
        geoConsensus.textContent = isEn
          ? `GeoIP split: ${summaryStr}`
          : `定位分歧：${summaryStr}`;
      }
    } else {
      geoConsensus.hidden = true;
    }

    const geoRowsHtml: string[] = [];
    for (const { id, label } of GEO_SOURCES) {
      if (id === 'ipinfo_lite' && payload.sources.ipinfo) continue;
      if (id === 'dbip_lite' && payload.sources.dbip) continue;
      const rec = payload.sources[id];
      const deg = degraded[id];
      if (!rec && !deg) continue;

      if (!rec && deg) {
        const skipMsg =
          deg === 'budget_exceeded'
            ? isEn
              ? '- (Skipped: quota protection)'
              : '-（配额保护跳过）'
            : '-';
        geoRowsHtml.push(`
          <tr>
            <td><span class="ip-source-name">${esc(label)}</span></td>
            <td class="data-missing">-</td>
            <td class="data-missing">${esc(skipMsg)}</td>
            <td class="data-missing">-</td>
            <td class="data-missing">-</td>
          </tr>
        `);
        continue;
      }

      const rirCell = rec.registered_country
        ? `${rec.registered_country.toUpperCase()}${rec.rir ? ` (${rec.rir})` : ''}`
        : rec.rir || '-';

      let geoCell = '-';
      if (rec.geo_country) {
        const cc = rec.geo_country.toUpperCase();
        const parts = [cc, rec.region, rec.city].filter(Boolean);
        const mismatch =
          sum.topGeoCountry &&
          cc !== sum.topGeoCountry &&
          sum.sortedVotes.length > 1;
        const cnWarn = cc === 'CN' && sum.topGeoCountry !== 'CN';
        if (mismatch || cnWarn) {
          geoCell = `<span class="ip-pill ip-pill-warn">${esc(parts.join(' · '))}</span>`;
        } else {
          geoCell = esc(parts.join(' · '));
        }
      }

      const asnTypeCell = normalizeUsageUpper(rec.asn_usage);
      const holderCell = rec.org || '-';

      geoRowsHtml.push(`
        <tr>
          <td><span class="ip-source-name">${esc(label)}</span></td>
          <td>${esc(rirCell)}</td>
          <td>${geoCell}</td>
          <td>${asnTypeCell === '-' ? '<span class="data-missing">-</span>' : esc(asnTypeCell)}</td>
          <td>${holderCell === '-' ? '<span class="data-missing">-</span>' : esc(holderCell)}</td>
        </tr>
      `);
    }
    geoTbody.innerHTML =
      geoRowsHtml.join('') ||
      `<tr><td colspan="5" class="data-missing">-</td></tr>`;

    // Section 2: 7-Column Fraud Score & Risk Flags Table
    renderRiskTable(payload);

    // Section 3A: Shodan InternetDB
    const shodan = payload.sources.shodan_internetdb;
    if (payload.family === 'ipv6') {
      shodanBadge.className = 'ip-pill ip-pill-neutral mono';
      shodanBadge.textContent = isEn ? 'IPv4 Only' : '仅支持 IPv4';
      shodanKv.innerHTML = `
        <div class="ip-kv-row">
          <span class="ip-kv-key">${isEn ? 'Coverage' : '说明'}</span>
          <span class="ip-kv-val">${isEn ? 'Shodan InternetDB only indexes IPv4 addresses.' : 'Shodan InternetDB 目前仅收录 IPv4 地址。'}</span>
        </div>
      `;
    } else if (shodan) {
      const ports = Array.isArray(shodan.metadata?.ports)
        ? (shodan.metadata!.ports as number[])
        : [];
      const vulns = Array.isArray(shodan.metadata?.vulns)
        ? (shodan.metadata!.vulns as string[])
        : [];
      const tags = Array.isArray(shodan.metadata?.tags)
        ? (shodan.metadata!.tags as string[])
        : [];
      const vulnsCount =
        typeof shodan.metadata?.vulns_count === 'number'
          ? shodan.metadata.vulns_count
          : vulns.length;

      if (vulnsCount > 0) {
        shodanBadge.className = 'ip-pill ip-pill-danger mono';
        shodanBadge.textContent = isEn
          ? `${ports.length} ports · ${vulnsCount} CVEs`
          : `${ports.length} 个开放端口 · ${vulnsCount} 条漏洞`;
      } else if (ports.length > 0) {
        shodanBadge.className = 'ip-pill ip-pill-warn mono';
        shodanBadge.textContent = isEn
          ? `${ports.length} open ports`
          : `${ports.length} 个开放端口`;
      } else {
        shodanBadge.className = 'ip-pill ip-pill-ok mono';
        shodanBadge.textContent = isEn ? 'No open ports' : '无开放端口';
      }

      const hostDisplay = shodan.hostname
        ? masked
          ? maskHostname(shodan.hostname)
          : shodan.hostname
        : '-';

      shodanKv.innerHTML = `
        <div class="ip-kv-row">
          <span class="ip-kv-key">${isEn ? 'Open Ports' : '开放端口'}</span>
          <span class="ip-kv-val mono">${ports.length > 0 ? esc(ports.join(', ')) : isEn ? 'None observed' : '未发现公网开放端口'}</span>
        </div>
        <div class="ip-kv-row">
          <span class="ip-kv-key">${isEn ? 'Hostname (PTR)' : '反向域名 (PTR)'}</span>
          <span class="ip-kv-val mono">${esc(hostDisplay)}</span>
        </div>
        <div class="ip-kv-row">
          <span class="ip-kv-key">${isEn ? 'Service Tags' : '服务标签'}</span>
          <span class="ip-kv-val mono">${tags.length > 0 ? esc(tags.join(', ')) : '-'}</span>
        </div>
        <div class="ip-kv-row">
          <span class="ip-kv-key">${isEn ? 'Historical CVEs' : '历史 CVE 漏洞'}</span>
          <span class="ip-kv-val mono">${vulns.length > 0 ? esc(vulns.slice(0, 6).join(', ')) : '0'}</span>
        </div>
      `;
    } else {
      shodanBadge.className = 'ip-pill ip-pill-neutral mono';
      shodanBadge.textContent = '-';
      shodanKv.innerHTML = `
        <div class="ip-kv-row">
          <span class="ip-kv-key">${isEn ? 'Open Ports' : '开放端口'}</span>
          <span class="ip-kv-val mono">-</span>
        </div>
      `;
    }

    // Section 3B: 25-Zone DNSBL
    const dnsbl = payload.sources.dnsbl;
    const isV6 = payload.family === 'ipv6';
    const applicableZones = CURATED_DNSBL_ZONES.filter((z) =>
      isV6 ? z.v6 : z.v4,
    );
    const listedSet = new Set(
      Array.isArray(dnsbl?.metadata?.listed_zones)
        ? (dnsbl!.metadata!.listed_zones as string[]).map((z) =>
            z.toLowerCase(),
          )
        : [],
    );
    const refusedSet = new Set(
      Array.isArray(dnsbl?.metadata?.refused_zones)
        ? (dnsbl!.metadata!.refused_zones as string[]).map((z) =>
            z.toLowerCase(),
          )
        : [],
    );

    if (dnsbl) {
      const hitCount = listedSet.size;
      const totalChecked =
        typeof dnsbl.metadata?.checked_count === 'number'
          ? dnsbl.metadata.checked_count
          : applicableZones.length;
      if (hitCount === 0) {
        dnsblBadge.className = 'ip-pill ip-pill-ok mono';
        dnsblBadge.textContent = isEn
          ? `0 / ${totalChecked} listed`
          : `0 / ${totalChecked} 命中黑名单`;
      } else {
        dnsblBadge.className = 'ip-pill ip-pill-danger mono';
        dnsblBadge.textContent = isEn
          ? `${hitCount} / ${totalChecked} listed`
          : `命中 ${hitCount} / ${totalChecked} 家黑名单`;
      }
      dnsblGrid.innerHTML = applicableZones
        .map(({ zone }) => {
          const zLow = zone.toLowerCase();
          let badgeHtml: string;
          if (listedSet.has(zLow)) {
            badgeHtml = `<span class="ip-pill ip-pill-danger">${isEn ? 'Listed' : '命中'}</span>`;
          } else if (refusedSet.has(zLow)) {
            badgeHtml = `<span class="ip-pill ip-pill-neutral">${isEn ? 'Refused' : '查询受限'}</span>`;
          } else {
            badgeHtml = `<span class="ip-pill ip-pill-ok">${isEn ? 'Clean' : '未命中'}</span>`;
          }
          return `<div class="ip-dnsbl-item"><span class="ip-dnsbl-zone" title="${esc(zone)}">${esc(zone)}</span>${badgeHtml}</div>`;
        })
        .join('');
    } else {
      dnsblBadge.className = 'ip-pill ip-pill-neutral mono';
      dnsblBadge.textContent = '-';
      dnsblGrid.innerHTML = '';
    }
  }

  function formatRiskScoreCell(
    id: string,
    rec: SourceData,
  ): { html: string; isFlagged: boolean } {
    if (id === 'greynoise') {
      const noise = rec.metadata?.noise === true;
      const riot = rec.metadata?.riot === true;
      const cls = String(rec.metadata?.classification || '');
      if (riot) {
        return {
          html: `<span class="ip-pill ip-pill-teal">${isEn ? 'RIOT public service' : '归入 RIOT 公共服务库'}</span>`,
          isFlagged: false,
        };
      }
      if (noise) {
        const mal = cls === 'malicious';
        return {
          html: `<span class="ip-pill ${mal ? 'ip-pill-danger' : 'ip-pill-warn'}">${
            mal
              ? isEn
                ? 'Malicious scanning'
                : '检出恶意扫描'
              : isEn
                ? 'Scanning observed'
                : '检出端口扫描'
          }</span>`,
          isFlagged: true,
        };
      }
      return {
        html: esc(isEn ? 'No scanning observed' : '未见扫描记录'),
        isFlagged: false,
      };
    }

    if (id === 'iphub') {
      const block = rec.metadata?.block;
      if (block === 1) {
        return {
          html: `<span class="ip-pill ip-pill-danger">${isEn ? 'Block 1 (Datacenter/VPN)' : '1 类（机房/代理）'}</span>`,
          isFlagged: true,
        };
      }
      if (block === 2) {
        return {
          html: `<span class="ip-pill ip-pill-warn">${isEn ? 'Block 2 (Mixed)' : '2 类（混合段）'}</span>`,
          isFlagged: true,
        };
      }
      if (block === 0) {
        return {
          html: esc(
            isEn ? 'Block 0 (Residential/Business)' : '0 类（家宽/商宽）',
          ),
          isFlagged: false,
        };
      }
    }

    if (rec.score && rec.score.max > 0) {
      const pct = Math.round((rec.score.score / rec.score.max) * 100);
      const color =
        pct >= 75
          ? 'var(--danger)'
          : pct >= 35
            ? 'var(--warning)'
            : 'var(--success)';
      let label = `${rec.score.score} / ${rec.score.max}`;
      if (id === 'abuseipdb') {
        const reports = rec.metadata?.total_reports;
        label =
          typeof reports === 'number'
            ? isEn
              ? `${rec.score.score}% (${reports} reports)`
              : `${rec.score.score}%（${reports} 次举报）`
            : `${rec.score.score}%`;
      }
      return {
        html: `<span class="ip-score-wrap"><span class="ip-score-track"><span class="ip-score-fill" style="width:${Math.max(pct, 4)}%;background:${color}"></span></span><span>${esc(label)}</span></span>`,
        isFlagged: pct >= 35,
      };
    }

    const anyTrue = Object.values(rec.flags || {}).some((v) => v === true);
    return {
      html: anyTrue
        ? `<span class="ip-pill ip-pill-warn">${isEn ? 'Matched' : '命中'}</span>`
        : esc(isEn ? 'Clean' : '未命中'),
      isFlagged: anyTrue,
    };
  }

  function formatFlagCell(val: boolean | undefined, warnTone = false): string {
    if (val === true) {
      const cls = warnTone ? 'ip-pill-warn' : 'ip-pill-danger';
      return `<span class="ip-pill ${cls}">${isEn ? 'Yes' : '是'}</span>`;
    }
    if (val === false) {
      return `<span style="color:var(--muted)">${isEn ? 'No' : '否'}</span>`;
    }
    return '<span class="data-missing">-</span>';
  }

  function renderRiskTable(payload: SelfPayload): void {
    const degraded = payload.degraded || {};
    const rows: Array<{ html: string; flagged: boolean }> = [];

    for (const { id, label } of RISK_SOURCES) {
      const rec = payload.sources[id];
      const deg = degraded[id];
      if (!rec && !deg) continue;

      if (!rec && deg) {
        const skipMsg =
          deg === 'budget_exceeded'
            ? isEn
              ? '- (Skipped: quota protection)'
              : '-（配额保护跳过）'
            : '-';
        rows.push({
          flagged: false,
          html: `
            <tr>
              <td><span class="ip-source-name">${esc(label)}</span></td>
              <td class="data-missing">${esc(skipMsg)}</td>
              <td class="data-missing">-</td>
              <td class="data-missing">-</td>
              <td class="data-missing">-</td>
              <td class="data-missing">-</td>
              <td class="data-missing">-</td>
            </tr>
          `,
        });
        continue;
      }

      const scoreCell = formatRiskScoreCell(id, rec);
      const f = rec.flags || {};
      const rowFlagged =
        scoreCell.isFlagged ||
        f.proxy === true ||
        f.vpn === true ||
        f.tor === true ||
        f.datacenter === true ||
        f.abuser === true;

      rows.push({
        flagged: rowFlagged,
        html: `
          <tr>
            <td><span class="ip-source-name">${esc(label)}</span></td>
            <td>${scoreCell.html}</td>
            <td>${formatFlagCell(f.proxy)}</td>
            <td>${formatFlagCell(f.vpn)}</td>
            <td>${formatFlagCell(f.tor)}</td>
            <td>${formatFlagCell(f.datacenter, true)}</td>
            <td>${formatFlagCell(f.abuser)}</td>
          </tr>
        `,
      });
    }

    const flaggedCount = rows.filter((r) => r.flagged).length;
    filterAllLabel.textContent = isEn
      ? `All (${rows.length})`
      : `全部 (${rows.length})`;
    filterFlaggedLabel.textContent = isEn
      ? `Flagged Only (${flaggedCount})`
      : `仅看命中项 (${flaggedCount})`;

    const visible =
      riskFilter === 'flagged' ? rows.filter((r) => r.flagged) : rows;
    if (visible.length === 0) {
      riskTbody.innerHTML = `<tr><td colspan="7" class="data-missing">${
        riskFilter === 'flagged'
          ? isEn
            ? 'No databases flagged risk factors for this IP.'
            : '没有数据库对该 IP 标记风险项。'
          : '-'
      }</td></tr>`;
    } else {
      riskTbody.innerHTML = visible.map((r) => r.html).join('');
    }
  }

  function buildMarkdownReport(): string {
    const lines: string[] = [
      isEn
        ? '### LowEndAFF IP Quality Report'
        : '### LowEndAFF IP 质量检测结果',
      '',
    ];
    for (const key of ['v4', 'v6'] as const) {
      const st = states[key];
      if (st.status !== 'ready' || !st.data) continue;
      const p = st.data;
      const sum = deriveSummary(p);
      const ipStr = masked ? maskIpAddress(p.ip) : p.ip;
      const verdict = sum.isBroadcast
        ? isEn
          ? `Broadcast (${sum.rirCountry} -> ${sum.topGeoCountry})`
          : `广播 IP（注册国 ${sum.rirCountry} → 定位 ${sum.topGeoCountry}）`
        : sum.isNativeMatch
          ? isEn
            ? `RIR Matches GeoIP (${sum.rirCountry})`
            : `RIR 与定位一致（${sum.rirCountry}）`
          : '-';
      lines.push(`#### ${key.toUpperCase()} · \`${ipStr}\``);
      lines.push(
        `- ASN: ${sum.asn ? `AS${sum.asn}` : '-'} (${sum.org || '-'})`,
      );
      lines.push(
        `- ${isEn ? 'Usage' : '属性'}: ASN=${sum.asnUsage}, Org=${sum.companyUsage}`,
      );
      lines.push(`- ${isEn ? 'Allocation' : '原生/广播'}: ${verdict}`);
      if (sum.scores.length > 0) {
        lines.push(
          `- ${isEn ? 'Fraud Scores' : '欺诈分范围'}: ${Math.min(...sum.scores)}–${Math.max(...sum.scores)} / 100`,
        );
      }
      lines.push('');
    }
    return lines.join('\n');
  }

  async function runDualStackProbe(): Promise<void> {
    const seq = ++runSeq;
    states.v4 = { status: 'loading' };
    states.v6 = { status: 'loading' };
    renderActiveStack();

    const p4 = probeEndpoint(v4Url).then((res) => {
      if (seq !== runSeq) return;
      states.v4 = res;
      if (
        res.status !== 'ready' &&
        activeStack === 'v4' &&
        states.v6.status === 'ready'
      ) {
        activeStack = 'v6';
      }
      renderActiveStack();
    });

    const p6 = probeEndpoint(v6Url).then((res) => {
      if (seq !== runSeq) return;
      states.v6 = res;
      if (
        res.status === 'ready' &&
        activeStack === 'v4' &&
        states.v4.status !== 'loading' &&
        states.v4.status !== 'ready'
      ) {
        activeStack = 'v6';
      }
      renderActiveStack();
    });

    await Promise.allSettled([p4, p6]);
  }

  // Event listeners
  root
    .querySelectorAll<HTMLButtonElement>('[data-ip-stack-tab]')
    .forEach((btn) => {
      btn.addEventListener('click', () => {
        activeStack = btn.dataset.ipStackTab as StackKey;
        renderActiveStack();
      });
    });

  root
    .querySelectorAll<HTMLButtonElement>('[data-ip-risk-filter]')
    .forEach((btn) => {
      btn.addEventListener('click', () => {
        riskFilter = btn.dataset.ipRiskFilter as 'all' | 'flagged';
        root
          .querySelectorAll<HTMLButtonElement>('[data-ip-risk-filter]')
          .forEach((b) => {
            b.setAttribute('aria-pressed', String(b === btn));
          });
        const cur = states[activeStack];
        if (cur.status === 'ready' && cur.data) {
          renderRiskTable(cur.data);
        }
      });
    });

  maskBtn.addEventListener('click', () => {
    masked = !masked;
    maskBtn.setAttribute('aria-pressed', String(masked));
    maskLabel.textContent = masked
      ? isEn
        ? 'Show Full IP'
        : '显示完整 IP'
      : isEn
        ? 'Mask IP'
        : 'IP 打码';
    renderActiveStack();
  });

  copyAddrBtn.addEventListener('click', async () => {
    const cur = states[activeStack];
    if (cur.status !== 'ready' || !cur.data) return;
    const text = masked ? maskIpAddress(cur.data.ip) : cur.data.ip;
    try {
      await navigator.clipboard.writeText(text);
      copyAddrLabel.textContent = isEn ? 'Copied' : '已复制';
      window.setTimeout(() => {
        copyAddrLabel.textContent = isEn ? 'Copy IP' : '复制 IP';
      }, 1400);
    } catch {}
  });

  copyReportBtn.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(buildMarkdownReport());
      copyReportLabel.textContent = isEn ? 'Copied!' : '已复制';
      window.setTimeout(() => {
        copyReportLabel.textContent = isEn ? 'Copy Report' : '复制结果';
      }, 1400);
    } catch {}
  });

  retestBtn.addEventListener('click', () => {
    void runDualStackProbe();
  });

  void runDualStackProbe();
}

initIpCheckPage();
