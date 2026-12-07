/**
 * Dual-stack & arbitrary-target IP quality probe (/ip/ and /en/ip/).
 * Supports automatic dual-stack exit probing (/v1/self), arbitrary public IP or
 * domain lookup (/v1/lookup/{ip} + DoH A/AAAA), dual-ISP horizontal matrix,
 * ASN bot ratio, threat feeds, JSON export, `@floating-ui/dom` tooltips,
 * and auto-masked 2x full-report PNG export via `modern-screenshot`.
 */
import {
  bindDelegatedFloatingTips,
  initHintHeadings,
} from '../lib/floating-tip';
import { regionDisplayName, type Locale } from '../lib/i18n';
import { bindRovingTabs } from '../lib/ui-client';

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

interface ClientContext {
  server_processing_ms?: number;
  http_version?: string;
  ua_os?: string;
  edge_tcp_rtt_ms?: number;
  tls_ja4?: string;
  tls_protocol?: string;
}

interface SelfPayload {
  version: number;
  ip: string;
  family: 'ipv4' | 'ipv6';
  sources: Record<string, SourceData>;
  degraded?: Record<string, string>;
  client_context?: ClientContext;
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
  httpRttMs?: number;
  retryAfterSecs?: number;
  errorMessage?: string;
}

interface WebRtcState {
  status: 'checking' | 'done';
  supported: boolean;
  publicIps: string[];
  hasMdns: boolean;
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

const DUAL_ISP_SOURCES: ReadonlyArray<{ id: string; label: string }> = [
  { id: 'layer3intel', label: 'Layer3 Intel' },
  { id: 'ipinfo', label: 'IPinfo' },
  { id: 'ipregistry', label: 'ipregistry' },
  { id: 'ipapi_is', label: 'ipapi.is' },
  { id: 'ip2location', label: 'IP2Location' },
  { id: 'ipdata', label: 'ipdata.co' },
  { id: 'abuseipdb', label: 'AbuseIPDB' },
  { id: 'dbip', label: 'DB-IP' },
  { id: 'iplocate', label: 'IPLocate' },
  { id: 'ipwhois', label: 'IPWHOIS' },
];

const GEO_SOURCES: ReadonlyArray<{ id: string; label: string }> = [
  { id: 'ripestat', label: 'RIPEstat' },
  { id: 'rdap', label: 'RDAP' },
  { id: 'layer3intel', label: 'Layer3 Intel' },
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
  { id: 'layer3intel', label: 'Layer3 Intel' },
  { id: 'scamalytics', label: 'Scamalytics' },
  { id: 'ipqs', label: 'IPQualityScore' },
  { id: 'abuseipdb', label: 'AbuseIPDB' },
  { id: 'ipapi_is', label: 'ipapi.is' },
  { id: 'proxycheck', label: 'ProxyCheck.io' },
  { id: 'iphub', label: 'IPHub' },
  { id: 'vpnapi', label: 'vpnapi.io' },
  { id: 'getipintel', label: 'GetIPIntel' },
  { id: 'ip2location', label: 'IP2Location' },
  { id: 'crowdsec', label: 'CrowdSec CTI' },
  { id: 'greynoise', label: 'GreyNoise' },
  { id: 'ipdata', label: 'ipdata.co' },
  { id: 'iplocate', label: 'IPLocate' },
  { id: 'ip2proxy', label: 'IP2Proxy LITE' },
  { id: 'wikimedia', label: 'Wikimedia GlobalBlocks' },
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
    case 'cable/dsl':
      return 'ISP';
    case 'hosting':
    case 'datacenter':
    case 'data center':
    case 'data center/web hosting/transit':
    case 'dch':
    case 'web hosting':
    case 'ses':
      return 'HOSTING';
    case 'business':
    case 'commercial':
    case 'com':
    case 'org':
    case 'corporate':
      return 'BUSINESS';
    case 'mobile':
    case 'mob':
    case 'mobile isp':
    case 'cellular':
      return 'MOBILE';
    case 'education':
    case 'edu':
    case 'college':
    case 'university':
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

function usageToneClass(upper: string): string {
  if (upper === '-') return 'ip-pill-neutral';
  if (upper === 'ISP' || upper === 'MOBILE') return 'ip-pill-ok';
  if (upper === 'RES_PROXY' || upper === 'DC_PROXY') return 'ip-pill-danger';
  if (
    upper === 'HOSTING' ||
    upper === 'CDN' ||
    upper === 'ISP_PROXY' ||
    upper === 'CORP_PROXY' ||
    upper === 'RELAY'
  ) {
    return 'ip-pill-warn';
  }
  if (upper === 'EDUCATION' || upper === 'GOVERNMENT') return 'ip-pill-teal';
  return 'ip-pill-blue';
}

function renderUsageBadge(upper: string, tip?: string): string {
  if (upper === '-') return '<span class="data-missing mono">-</span>';
  const tipAttr = tip ? ` data-tip="${esc(tip)}"` : '';
  return `<span class="ip-pill ${usageToneClass(upper)} mono"${tipAttr}>${esc(upper)}</span>`;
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

function maskPrefix(cidr: string): string {
  if (!cidr || cidr === '-') return '-';
  const [addr, len] = cidr.split('/');
  if (!addr) return cidr;
  return len ? `${maskIpAddress(addr)}/${len}` : maskIpAddress(addr);
}

function maskHostname(host: string, rawIp?: string): string {
  let out = host;
  if (rawIp && rawIp.includes('.')) {
    const o = rawIp.split('.');
    if (o.length === 4) {
      const variants = [
        o.join('.'),
        o.join('-'),
        [...o].reverse().join('.'),
        [...o].reverse().join('-'),
        o.join(''),
      ];
      for (const v of variants) {
        if (v.length >= 7) out = out.split(v).join('*.*');
      }
    }
  }
  return out
    .replace(/\b\d{1,3}(?:[-.]\d{1,3}){2,3}\b/g, '*.*')
    .replace(/\b[0-9a-f]{4}(?::[0-9a-f]{1,4}){2,}\b/gi, '*:*');
}

function formatDms(deg: number, posHem: string, negHem: string): string {
  const abs = Math.abs(deg);
  const d = Math.floor(abs);
  const mFloat = (abs - d) * 60;
  const m = Math.floor(mFloat);
  const s = Math.round((mFloat - m) * 60);
  return `${d}°${m}′${s}″${deg >= 0 ? posHem : negHem}`;
}

function isValidIpv4(raw: string): boolean {
  if (!/^(\d{1,3}\.){3}\d{1,3}$/.test(raw)) return false;
  return raw.split('.').every((part) => {
    const n = Number(part);
    return Number.isInteger(n) && n >= 0 && n <= 255;
  });
}

function isNonGlobalIpv4(raw: string): boolean {
  const [a, b, c, d] = raw.split('.').map(Number);
  if (a === 0 || a === 10 || a === 127 || a >= 224) return true;
  if (a === 169 && b === 254) return true;
  if (a === 172 && b >= 16 && b <= 31) return true;
  if (a === 192 && b === 168) return true;
  if (a === 100 && b >= 64 && b <= 127) return true;
  if (a === 192 && b === 0 && (c === 0 || c === 2)) return true;
  if (a === 198 && (b === 18 || b === 19)) return true;
  if (a === 198 && b === 51 && c === 100) return true;
  if (a === 203 && b === 0 && c === 113) return true;
  if (a === 255 && b === 255 && c === 255 && d === 255) return true;
  return false;
}

function isPlausibleIpv6(raw: string): boolean {
  if (!raw.includes(':')) return false;
  return /^[0-9a-fA-F:.]{2,45}$/.test(raw);
}

function isNonGlobalIpv6(raw: string): boolean {
  const low = raw.trim().toLowerCase();
  if (low === '::' || low === '::1') return true;
  if (
    low.startsWith('fe8') ||
    low.startsWith('fe9') ||
    low.startsWith('fea') ||
    low.startsWith('feb')
  ) {
    return true;
  }
  if (low.startsWith('fc') || low.startsWith('fd') || low.startsWith('ff')) {
    return true;
  }
  if (low.startsWith('2001:db8:') || low.startsWith('100::')) return true;
  return false;
}

function isDomainName(raw: string): boolean {
  if (raw.includes(':') || isValidIpv4(raw)) return false;
  return /^(?:[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?\.)+[a-zA-Z]{2,63}$/.test(
    raw,
  );
}

async function resolveDomainDoh(
  domain: string,
): Promise<{ v4?: string; v6?: string }> {
  const queryType = async (
    rrType: 'A' | 'AAAA',
  ): Promise<string | undefined> => {
    const code = rrType === 'A' ? 1 : 28;
    const endpoints = [
      `https://cloudflare-dns.com/dns-query?name=${encodeURIComponent(domain)}&type=${rrType}`,
      `https://dns.google/resolve?name=${encodeURIComponent(domain)}&type=${rrType}`,
    ];
    for (const url of endpoints) {
      try {
        const res = await fetchWithTimeout(
          url,
          { headers: { Accept: 'application/dns-json' } },
          4500,
        );
        if (!res.ok) continue;
        const body = (await res.json()) as {
          Answer?: Array<{ type: number; data: string }>;
        };
        for (const ans of body.Answer || []) {
          const data = String(ans.data || '').trim();
          if (ans.type === code && data) {
            if (rrType === 'A' && isValidIpv4(data) && !isNonGlobalIpv4(data)) {
              return data;
            }
            if (
              rrType === 'AAAA' &&
              isPlausibleIpv6(data) &&
              !isNonGlobalIpv6(data)
            ) {
              return data;
            }
          }
        }
      } catch {}
    }
    return undefined;
  };

  const [v4, v6] = await Promise.all([queryType('A'), queryType('AAAA')]);
  return { v4, v6 };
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

async function probeEndpoint(
  baseUrl: string,
  targetIp?: string,
): Promise<StackState> {
  const t0 = performance.now();
  try {
    const chT0 = performance.now();
    const chRes = await fetchWithTimeout(
      `${baseUrl}/v1/challenge`,
      { method: 'GET', credentials: 'omit', cache: 'no-store' },
      5500,
    );
    const chRttMs = Math.max(1, Math.round(performance.now() - chT0));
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

    const path = targetIp
      ? `${baseUrl}/v1/lookup/${encodeURIComponent(targetIp)}`
      : `${baseUrl}/v1/self`;
    const selfT0 = performance.now();
    const selfRes = await fetchWithTimeout(
      path,
      {
        method: 'GET',
        headers,
        credentials: 'omit',
        cache: 'no-store',
      },
      26000,
    );
    const selfHeaderMs = performance.now() - selfT0;
    if (selfRes.status === 429) {
      const retry = Number(selfRes.headers.get('Retry-After') || '30');
      return { status: 'rate_limited', retryAfterSecs: retry };
    }
    if (!selfRes.ok) {
      const errBody = (await selfRes.json().catch(() => null)) as {
        message?: string;
      } | null;
      return {
        status: 'error',
        errorMessage: errBody?.message || `HTTP ${selfRes.status}`,
      };
    }
    const payload = (await selfRes.json()) as SelfPayload;
    const srvMs =
      typeof payload.client_context?.server_processing_ms === 'number'
        ? payload.client_context.server_processing_ms
        : 0;
    const warmNetRtt = Math.max(1, Math.round(selfHeaderMs - srvMs));
    const httpRttMs = Math.min(chRttMs, warmNetRtt);
    return {
      status: 'ready',
      data: payload,
      elapsedMs: Math.round(performance.now() - t0),
      httpRttMs,
    };
  } catch {
    return { status: 'unreachable' };
  }
}

function canonicalizeIpForCompare(raw: string): string {
  const trimmed = raw.trim().toLowerCase();
  if (!trimmed.includes(':')) return trimmed;
  const [leftRaw, rightRaw] = trimmed.split('::');
  const left = leftRaw ? leftRaw.split(':').filter(Boolean) : [];
  const right =
    rightRaw !== undefined ? rightRaw.split(':').filter(Boolean) : [];
  const missing = trimmed.includes('::')
    ? Math.max(0, 8 - left.length - right.length)
    : 0;
  const full = [
    ...left,
    ...Array.from({ length: missing }, () => '0'),
    ...right,
  ];
  if (full.length !== 8) return trimmed;
  return full.map((g) => g.padStart(4, '0')).join(':');
}

function getTimezoneOffsetMinutes(tz: string): number | undefined {
  try {
    const parts = new Intl.DateTimeFormat('en-US', {
      timeZone: tz,
      timeZoneName: 'shortOffset',
    }).formatToParts(new Date());
    const token = parts.find((p) => p.type === 'timeZoneName')?.value || '';
    if (token === 'GMT' || token === 'UTC') return 0;
    const m = token.match(/(?:GMT|UTC)([+-])(\d{1,2})(?::(\d{2}))?/);
    if (!m) return undefined;
    const sign = m[1] === '-' ? -1 : 1;
    const hours = Number(m[2] || 0);
    const mins = Number(m[3] || 0);
    return sign * (hours * 60 + mins);
  } catch {
    return undefined;
  }
}

function detectBrowserPlatformOs(): string | undefined {
  const nav = navigator as Navigator & {
    userAgentData?: { platform?: string };
  };
  const raw = (
    nav.userAgentData?.platform ||
    navigator.platform ||
    navigator.userAgent ||
    ''
  ).toLowerCase();
  if (!raw) return undefined;
  if (raw.includes('iphone') || raw.includes('ipad') || raw.includes('ios')) {
    return 'iOS';
  }
  if (raw.includes('android')) return 'Android';
  if (raw.includes('mac')) return 'macOS';
  if (raw.includes('win')) return 'Windows';
  if (raw.includes('cros')) return 'ChromeOS';
  if (raw.includes('linux')) return 'Linux';
  return undefined;
}

async function probeWebRtcPublicIps(): Promise<Omit<WebRtcState, 'status'>> {
  const PeerConn =
    typeof window !== 'undefined'
      ? window.RTCPeerConnection ||
        (
          window as Window & {
            webkitRTCPeerConnection?: typeof RTCPeerConnection;
          }
        ).webkitRTCPeerConnection
      : undefined;
  if (!PeerConn) {
    return { supported: false, publicIps: [], hasMdns: false };
  }

  const found = new Map<string, string>();
  let hasMdns = false;
  let pc: RTCPeerConnection | null = null;
  try {
    pc = new PeerConn({
      iceServers: [
        {
          urls: [
            'stun:stun.cloudflare.com:3478',
            'stun:stun.l.google.com:19302',
          ],
        },
      ],
    });
    pc.createDataChannel('ip-check');

    await new Promise<void>((resolve) => {
      const timer = window.setTimeout(() => resolve(), 2200);
      const finish = () => {
        window.clearTimeout(timer);
        resolve();
      };
      pc!.onicecandidate = (ev) => {
        if (!ev.candidate) {
          finish();
          return;
        }
        const line = ev.candidate.candidate || '';
        if (line.includes('.local')) hasMdns = true;
        const v4Matches = line.match(/\b(?:\d{1,3}\.){3}\d{1,3}\b/g) || [];
        for (const ip of v4Matches) {
          if (isValidIpv4(ip) && !isNonGlobalIpv4(ip)) {
            found.set(canonicalizeIpForCompare(ip), ip);
          }
        }
        const tokens = line.split(/\s+/);
        for (const tok of tokens) {
          if (
            tok.includes(':') &&
            isPlausibleIpv6(tok) &&
            !isNonGlobalIpv6(tok)
          ) {
            found.set(canonicalizeIpForCompare(tok), tok.toLowerCase());
          }
        }
      };
      pc!.onicegatheringstatechange = () => {
        if (pc?.iceGatheringState === 'complete') finish();
      };
      pc!
        .createOffer()
        .then((offer) => pc!.setLocalDescription(offer))
        .catch(() => finish());
    });
  } catch {
    return { supported: false, publicIps: [], hasMdns: false };
  } finally {
    try {
      pc?.close();
    } catch {}
  }

  return {
    supported: true,
    publicIps: [...found.values()],
    hasMdns,
  };
}

function extractEntityNames(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  const out: string[] = [];
  for (const item of raw) {
    if (typeof item === 'string' && item.trim()) {
      out.push(item.trim());
    } else if (
      item &&
      typeof item === 'object' &&
      typeof (item as { name?: unknown }).name === 'string'
    ) {
      const n = ((item as { name: string }).name || '').trim();
      if (n && !out.includes(n)) out.push(n);
    }
  }
  return out;
}

function triggerDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  window.setTimeout(() => URL.revokeObjectURL(url), 1200);
}

function initIpCheckPage(): void {
  const root = document.querySelector<HTMLElement>('[data-ip-check-root]');
  if (!root) return;

  const locale: Locale = root.dataset.locale === 'en' ? 'en' : 'zh';
  const isEn = locale === 'en';
  const v4Url = root.dataset.v4Endpoint || 'https://v4.ip.lowendaff.com';
  const v6Url = root.dataset.v6Endpoint || 'https://v6.ip.lowendaff.com';

  const assetsEl = root.querySelector<HTMLScriptElement>(
    '[data-ip-assets-json]',
  );
  let parsedAssets: {
    flags?: string[];
    icons?: Record<string, string>;
  } = {};
  try {
    parsedAssets = JSON.parse(assetsEl?.textContent || '{}');
  } catch {}
  const validFlags = new Set<string>(parsedAssets.flags || []);
  const inlineIcons = parsedAssets.icons || {};
  const FLAG_ALIASES: Record<string, string> = {
    uk: 'gb-ukm',
    gb: 'gb-ukm',
  };

  const flagKeyFor = (cc: string | undefined): string | null => {
    if (!cc) return null;
    const norm = cc.trim().toLowerCase();
    const key = FLAG_ALIASES[norm] ?? norm;
    return validFlags.has(key) ? key : null;
  };

  const renderFlagHtml = (cc: string | undefined, height = 14): string => {
    const key = flagKeyFor(cc);
    if (!key) return '';
    const width = Math.round(height * (4 / 3));
    return `<span class="flag-badge" style="width:${width}px;height:${height}px" aria-hidden="true"><img src="/flags/${esc(key)}.svg" width="${width}" height="${height}" alt="" decoding="async" /></span>`;
  };

  const renderSourceLabel = (id: string, label: string): string => {
    const brandSvg = id === 'cloudflare' ? inlineIcons.cloudflare || '' : '';
    const iconHtml = brandSvg
      ? `<span class="ip-source-icon" aria-hidden="true">${brandSvg}</span>`
      : '';
    return `<span class="ip-source-name">${iconHtml}${esc(label)}</span>`;
  };

  const countryName = (cc: string | undefined): string => {
    if (!cc || cc.length !== 2) return '';
    return regionDisplayName(cc, locale);
  };

  initHintHeadings(root);
  bindDelegatedFloatingTips(root);

  let activeStack: StackKey = 'v4';
  let masked = false;
  let riskFilter: 'all' | 'flagged' = 'all';
  let runSeq = 0;
  let queryMode: 'self' | 'custom' = 'self';
  let customTargetLabel = '';
  let customTargets: { v4?: string; v6?: string } = {};

  const states: Record<StackKey, StackState> = {
    v4: { status: 'loading' },
    v6: { status: 'loading' },
  };
  let webRtc: WebRtcState = {
    status: 'checking',
    supported: true,
    publicIps: [],
    hasMdns: false,
  };

  const maskBtn = root.querySelector<HTMLButtonElement>(
    '[data-ip-mask-toggle]',
  )!;
  const maskLabel = root.querySelector<HTMLElement>('[data-ip-mask-label]')!;
  const exportPngBtn = root.querySelector<HTMLButtonElement>(
    '[data-ip-export-png]',
  )!;
  const exportPngLabel = root.querySelector<HTMLElement>(
    '[data-ip-export-png-label]',
  )!;
  const exportJsonBtn = root.querySelector<HTMLButtonElement>(
    '[data-ip-export-json]',
  )!;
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

  const queryForm = root.querySelector<HTMLFormElement>(
    '[data-ip-query-form]',
  )!;
  const queryInput = root.querySelector<HTMLInputElement>(
    '[data-ip-query-input]',
  )!;
  const backSelfBtn = root.querySelector<HTMLButtonElement>(
    '[data-ip-back-self]',
  )!;
  const queryStatus = root.querySelector<HTMLElement>(
    '[data-ip-query-status]',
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
  const modePill = root.querySelector<HTMLElement>('[data-ip-mode-pill]')!;
  const countryPill = root.querySelector<HTMLElement>(
    '[data-ip-country-pill]',
  )!;
  const verdictPill = root.querySelector<HTMLElement>(
    '[data-ip-verdict-pill]',
  )!;
  const ispPill = root.querySelector<HTMLElement>('[data-ip-isp-pill]')!;
  const sublineEl = root.querySelector<HTMLElement>('[data-ip-subline]')!;

  const basicDl = root.querySelector<HTMLElement>('[data-ip-basic-dl]')!;
  const routingDl = root.querySelector<HTMLElement>('[data-ip-routing-dl]')!;

  const clientCheckSection = root.querySelector<HTMLElement>(
    '[data-ip-client-check-section]',
  )!;
  const clientSummaryPill = root.querySelector<HTMLElement>(
    '[data-ip-client-summary]',
  )!;
  const clientGrid = root.querySelector<HTMLElement>('[data-ip-client-grid]')!;

  const dualIspSummary = root.querySelector<HTMLElement>(
    '[data-ip-dual-isp-summary]',
  )!;
  const usageTbody = root.querySelector<HTMLElement>('[data-ip-usage-tbody]')!;

  const geoConsensus = root.querySelector<HTMLElement>(
    '[data-ip-geo-consensus]',
  )!;
  const geoTbody = root.querySelector<HTMLElement>('[data-ip-geo-tbody]')!;

  const scoreBarsWrap = root.querySelector<HTMLElement>(
    '[data-ip-score-bars-wrap]',
  )!;
  const scoreBarsGrid = root.querySelector<HTMLElement>(
    '[data-ip-score-bars]',
  )!;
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

  function showQueryHint(msg: string, isError = false): void {
    if (!msg) {
      queryStatus.hidden = true;
      queryStatus.textContent = '';
      delete queryStatus.dataset.error;
      return;
    }
    queryStatus.hidden = false;
    queryStatus.textContent = msg;
    queryStatus.dataset.error = String(isError);
  }

  function deriveSummary(payload: SelfPayload) {
    const s = payload.sources || {};
    const primaryOrder = [
      'ripestat',
      'ipapi_is',
      'layer3intel',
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
    let timezone: string | undefined;
    for (const id of primaryOrder) {
      const rec = s[id];
      if (!rec) continue;
      if (!asn && rec.asn) asn = rec.asn;
      if (!org && rec.org) org = rec.org;
      if (!hostname && rec.hostname) hostname = rec.hostname;
      if (!timezone && rec.timezone) timezone = rec.timezone;
    }
    if (!hostname && s.shodan_internetdb?.hostname) {
      hostname = s.shodan_internetdb.hostname;
    }

    const bgpPrefix =
      (typeof s.ripestat?.metadata?.bgp_prefix === 'string' &&
        s.ripestat.metadata.bgp_prefix) ||
      (typeof s.layer3intel?.metadata?.bgp_prefix === 'string' &&
        s.layer3intel.metadata.bgp_prefix) ||
      (typeof s.ipapi_is?.metadata?.bgp_prefix === 'string' &&
        s.ipapi_is.metadata.bgp_prefix) ||
      (typeof s.rdap?.metadata?.cidr === 'string' && s.rdap.metadata.cidr) ||
      undefined;

    const moas = s.ripestat?.metadata?.moas === true;
    const originAsns = Array.isArray(s.ripestat?.metadata?.origin_asns)
      ? (s.ripestat!.metadata!.origin_asns as number[])
      : [];
    const rdapHandle =
      typeof s.rdap?.metadata?.handle === 'string'
        ? s.rdap.metadata.handle
        : undefined;

    const rirName =
      s.ripestat?.rir || s.rdap?.rir || s.ipapi_is?.rir || s.iplocate?.rir;

    // AS domain & ASN created date
    let asDomain: string | undefined;
    for (const id of [
      'ipapi_is',
      'ipinfo',
      'ipinfo_lite',
      'ip2location',
      'ipdata',
    ]) {
      const d = s[id]?.metadata?.as_domain;
      if (typeof d === 'string' && d.trim()) {
        asDomain = d.trim();
        break;
      }
    }
    const asnCreated =
      typeof s.ipapi_is?.metadata?.asn_created === 'string'
        ? s.ipapi_is.metadata.asn_created
        : undefined;

    // Anycast multi-source check
    const anycastHits: string[] = [];
    let anycastObservedFalse = false;
    for (const [id, name] of [
      ['ipinfo', 'IPinfo'],
      ['iplocate', 'IPLocate'],
      ['ip2location', 'IP2Location'],
    ] as const) {
      const v = s[id]?.metadata?.anycast;
      if (v === true) anycastHits.push(name);
      else if (v === false) anycastObservedFalse = true;
    }

    // Coordinates & Continent & Postal from MaxMind / DB-IP MMDB
    const mmMeta = s.maxmind?.metadata || s.dbip_lite?.metadata || {};
    const lat = typeof mmMeta.lat === 'number' ? mmMeta.lat : undefined;
    const lon = typeof mmMeta.lon === 'number' ? mmMeta.lon : undefined;
    const accuracyKm =
      typeof mmMeta.accuracy_km === 'number' ? mmMeta.accuracy_km : undefined;
    const continent =
      (typeof mmMeta.continent === 'string' && mmMeta.continent) ||
      (typeof s.ipinfo_lite?.metadata?.continent === 'string' &&
        s.ipinfo_lite.metadata.continent) ||
      undefined;
    const postal =
      typeof mmMeta.postal === 'string' ? mmMeta.postal : undefined;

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
      s.ipapi_is?.registered_country ||
      s.maxmind?.registered_country
    )?.toUpperCase();

    // Dual-ISP usage
    const asnUsage = normalizeUsageUpper(
      s.ipapi_is?.asn_usage ||
        s.ipinfo?.asn_usage ||
        s.ipregistry?.asn_usage ||
        s.ip2location?.asn_usage ||
        s.ipdata?.asn_usage ||
        s.abuseipdb?.asn_usage ||
        s.dbip?.asn_usage,
    );
    const companyUsage = normalizeUsageUpper(
      s.ipapi_is?.company_usage ||
        s.ipinfo?.company_usage ||
        s.ipregistry?.company_usage ||
        s.ip2location?.company_usage ||
        s.iplocate?.company_usage,
    );

    // Mobile carrier multi-source votes
    const mobileVotes: Array<{ label: string; isMobile: boolean }> = [];
    for (const { id, label } of DUAL_ISP_SOURCES) {
      const rec = s[id];
      if (!rec) continue;
      const metaMob = rec.metadata?.is_mobile;
      if (typeof metaMob === 'boolean') {
        mobileVotes.push({ label, isMobile: metaMob });
      } else {
        const u = normalizeUsageUpper(rec.asn_usage || rec.company_usage);
        if (u !== '-') {
          mobileVotes.push({ label, isMobile: u === 'MOBILE' });
        }
      }
    }

    // Cloudflare Radar ASN bot/human ratio
    const radarMeta = s.cloudflare_radar?.metadata;
    const botPct =
      typeof radarMeta?.bot_pct === 'number' ? radarMeta.bot_pct : undefined;
    const humanPct =
      typeof radarMeta?.human_pct === 'number'
        ? radarMeta.human_pct
        : undefined;
    const radarRange =
      typeof radarMeta?.date_range === 'string' ? radarMeta.date_range : '7d';

    // Scores & aggregated boolean flags
    const scores: number[] = [];
    const flagHits: Record<string, number> = {
      proxy: 0,
      vpn: 0,
      tor: 0,
      datacenter: 0,
      abuser: 0,
      robot: 0,
      relay: 0,
    };
    for (const { id } of RISK_SOURCES) {
      const rec = s[id];
      if (!rec) continue;
      if (rec.score && rec.score.max > 0) {
        scores.push(Math.round((rec.score.score / rec.score.max) * 100));
      }
      for (const k of [
        'proxy',
        'vpn',
        'tor',
        'datacenter',
        'abuser',
        'robot',
      ] as const) {
        if (rec.flags?.[k] === true) flagHits[k] += 1;
      }
      if (
        rec.metadata?.relay === true ||
        rec.metadata?.residential_proxy === true ||
        rec.metadata?.is_residential_proxy === true ||
        Boolean(rec.metadata?.privacy_service)
      ) {
        flagHits.relay += 1;
      }
    }

    const isNativeMatch = Boolean(
      rirCountry && topGeoCountry && rirCountry === topGeoCountry,
    );
    const isBroadcast = Boolean(
      rirCountry && topGeoCountry && rirCountry !== topGeoCountry,
    );

    // Layer3 Intel, RDAP lease chain & RIPEstat BGP routing history / RPKI
    const l3Meta = s.layer3intel?.metadata;
    const l3Tier = typeof l3Meta?.tier === 'string' ? l3Meta.tier : undefined;
    const l3InfraType =
      typeof l3Meta?.infra_type === 'string' ? l3Meta.infra_type : undefined;
    const l3ResScore =
      typeof l3Meta?.residential_proxy_score === 'number'
        ? l3Meta.residential_proxy_score
        : undefined;
    const l3ResProxy =
      l3Meta?.is_residential_proxy === true ||
      (typeof l3ResScore === 'number' && l3ResScore >= 40);
    const l3ResDays7d =
      typeof l3Meta?.residential_proxy_days_7d === 'number'
        ? l3Meta.residential_proxy_days_7d
        : undefined;
    const l3ResDays30d =
      typeof l3Meta?.residential_proxy_days_30d === 'number'
        ? l3Meta.residential_proxy_days_30d
        : undefined;
    const l3ResProviders = Array.isArray(l3Meta?.residential_proxy_providers)
      ? (l3Meta.residential_proxy_providers as string[])
      : [];
    const l3Operators = extractEntityNames(l3Meta?.operators);
    const l3LeasedFrom = extractEntityNames(l3Meta?.leased_from);
    const l3Exits24 =
      typeof l3Meta?.proxy_exits_24 === 'number'
        ? l3Meta.proxy_exits_24
        : undefined;
    const l3AlwaysOn24 =
      typeof l3Meta?.proxy_always_on_24 === 'number'
        ? l3Meta.proxy_always_on_24
        : undefined;
    const l3RoutingShape =
      typeof l3Meta?.routing_shape === 'string'
        ? l3Meta.routing_shape
        : undefined;
    const l3RoutingOrigins =
      typeof l3Meta?.routing_origins === 'number'
        ? l3Meta.routing_origins
        : undefined;
    const l3RoutingFirstSeen =
      typeof l3Meta?.routing_first_seen === 'string'
        ? l3Meta.routing_first_seen
        : undefined;
    const l3RoutingCurrentSince =
      typeof l3Meta?.routing_current_since === 'string'
        ? l3Meta.routing_current_since
        : undefined;
    const l3RiskReasons = Array.isArray(l3Meta?.risk_reasons)
      ? (l3Meta.risk_reasons as string[])
      : [];

    const rdapAllocType =
      typeof s.rdap?.metadata?.allocation_type === 'string'
        ? s.rdap.metadata.allocation_type
        : undefined;
    const rdapRegDate =
      (typeof s.rdap?.metadata?.registered_date === 'string' &&
        s.rdap.metadata.registered_date) ||
      (typeof l3Meta?.registered_date === 'string' && l3Meta.registered_date) ||
      undefined;
    const rdapLastChanged =
      typeof s.rdap?.metadata?.last_changed_date === 'string'
        ? s.rdap.metadata.last_changed_date
        : undefined;
    const rdapLeaseHint = s.rdap?.metadata?.lease_hint === true;
    const rdapLeaseIndicators = Array.isArray(
      s.rdap?.metadata?.lease_indicators,
    )
      ? (s.rdap!.metadata!.lease_indicators as string[])
      : [];

    const rpkiRaw =
      (typeof s.ripestat?.metadata?.rpki_status === 'string' &&
        s.ripestat.metadata.rpki_status) ||
      (typeof l3Meta?.rpki === 'string' && l3Meta.rpki) ||
      undefined;
    const rpkiStatus = rpkiRaw ? rpkiRaw.toLowerCase() : undefined;

    const ripeFirstSeen =
      typeof s.ripestat?.metadata?.first_seen_time === 'string'
        ? s.ripestat.metadata.first_seen_time
        : undefined;
    const ripeFirstOrigin =
      typeof s.ripestat?.metadata?.first_seen_origin === 'number'
        ? s.ripestat.metadata.first_seen_origin
        : undefined;
    const ripeOriginChanged = s.ripestat?.metadata?.origin_changed === true;
    const ripePeersSeeing =
      typeof s.ripestat?.metadata?.ris_peers_seeing === 'number'
        ? s.ripestat.metadata.ris_peers_seeing
        : undefined;
    const ripeTotalPeers =
      typeof s.ripestat?.metadata?.total_ris_peers === 'number'
        ? s.ripestat.metadata.total_ris_peers
        : undefined;
    const ripeIrrSources = Array.isArray(s.ripestat?.metadata?.irr_sources)
      ? (s.ripestat!.metadata!.irr_sources as string[])
      : [];

    const crowdsecRangeScore =
      typeof s.crowdsec?.metadata?.ip_range_score === 'number'
        ? s.crowdsec.metadata.ip_range_score
        : undefined;
    const ipapiOrgScoreRaw =
      typeof s.ipapi_is?.metadata?.company_score_raw === 'string'
        ? s.ipapi_is.metadata.company_score_raw
        : undefined;

    // 4-Tier Honest Network Verdict (closes the "Dual-ISP + 0 score = Native Residential" blind spot)
    const isDatacenterTier =
      l3InfraType === 'hosting' ||
      l3InfraType === 'datacenter_proxy' ||
      ((asnUsage === 'HOSTING' || companyUsage === 'HOSTING') &&
        !(asnUsage === 'ISP' && companyUsage === 'ISP'));
    const isLeasedOrProxyIsp =
      !isDatacenterTier &&
      (l3InfraType === 'isp_proxy' ||
        l3InfraType === 'relay' ||
        l3InfraType === 'corporate_proxy' ||
        l3ResProxy ||
        l3Operators.length > 0 ||
        l3LeasedFrom.length > 0 ||
        rdapLeaseHint ||
        (typeof l3Exits24 === 'number' && l3Exits24 >= 5));
    const isBroadcastOrChurn =
      !isDatacenterTier &&
      !isLeasedOrProxyIsp &&
      (isBroadcast ||
        l3RoutingShape === 'rotating' ||
        l3RoutingShape === 'reactivated');
    const isTrueNativeIsp =
      !isDatacenterTier &&
      !isLeasedOrProxyIsp &&
      !isBroadcastOrChurn &&
      isNativeMatch &&
      (asnUsage === 'ISP' || asnUsage === 'MOBILE') &&
      (companyUsage === 'ISP' ||
        companyUsage === 'MOBILE' ||
        companyUsage === 'BUSINESS' ||
        companyUsage === '-');

    type VerdictTier =
      | 'native_isp'
      | 'leased_isp'
      | 'broadcast_or_churn'
      | 'datacenter'
      | 'standard';
    let verdictTier: VerdictTier = 'standard';
    let verdictLabel = '';
    let verdictTone = 'ip-pill-neutral';
    let verdictTip = '';

    if (isDatacenterTier) {
      verdictTier = 'datacenter';
      const isDcProxy =
        l3InfraType === 'datacenter_proxy' || flagHits.proxy >= 2;
      verdictTone = isDcProxy ? 'ip-pill-danger' : 'ip-pill-warn';
      verdictLabel = isDcProxy
        ? isEn
          ? 'Datacenter Proxy / VPN Exit'
          : '机房代理 / 商业出口段'
        : isBroadcast
          ? isEn
            ? `Broadcast Hosting (${rirCountry} -> ${topGeoCountry})`
            : `广播机房托管段（${rirCountry} → ${topGeoCountry}）`
          : isEn
            ? 'Datacenter / Hosting Subnet'
            : '机房托管 / 数据中心段';
      verdictTip = isEn
        ? 'Classified as hosting/datacenter infrastructure by L3 routing or majority ASN/company usage databases.'
        : '底层路由或多数数据库判定为托管机房/云服务器网段，非家庭宽带接入线。';
    } else if (isLeasedOrProxyIsp) {
      verdictTier = 'leased_isp';
      verdictTone = l3ResProxy ? 'ip-pill-danger' : 'ip-pill-warn';
      verdictLabel = l3ResProxy
        ? isEn
          ? 'Residential Proxy Pool Exit'
          : '家宽代理池共享节点'
        : isEn
          ? 'Static ISP / Leased Proxy Range'
          : '静态 ISP / 疑似商业转租段';
      const clues: string[] = [];
      if (l3InfraType) clues.push(`Layer3=${l3InfraType}`);
      if (l3Operators.length > 0)
        clues.push(
          `${isEn ? 'Operator' : '运营方'}: ${l3Operators.join(', ')}`,
        );
      if (l3LeasedFrom.length > 0)
        clues.push(
          `${isEn ? 'Leased from' : '上游转租'}: ${l3LeasedFrom.join(', ')}`,
        );
      if (typeof l3Exits24 === 'number' && l3Exits24 > 0)
        clues.push(
          isEn
            ? `${l3Exits24} proxy exits in /24`
            : `同 /24 检出 ${l3Exits24} 个代理出口`,
        );
      if (rdapLeaseHint) clues.push(`RDAP: ${rdapLeaseIndicators.join(', ')}`);
      verdictTip = isEn
        ? `Even when static GeoIP tables show ISP, L3/RIR signals indicate commercial sub-leasing or proxy exits (${clues.join(' · ')}).`
        : `虽然部分传统库标为双 ISP，但底层路由或 RIR 记录检出商业转租/代理池特征（${clues.join(' · ')}）。`;
    } else if (isBroadcastOrChurn) {
      verdictTier = 'broadcast_or_churn';
      verdictTone = 'ip-pill-warn';
      verdictLabel = isBroadcast
        ? isEn
          ? `Broadcast Subnet (${rirCountry} -> ${topGeoCountry})`
          : `跨国广播段（注册 ${rirCountry} → 定位 ${topGeoCountry}）`
        : isEn
          ? `Churning BGP Subnet (${l3RoutingShape})`
          : `近期换手 / 路由轮转网段（${l3RoutingShape}）`;
      verdictTip = isBroadcast
        ? isEn
          ? 'RIR top-level allocation country differs from operational GeoIP consensus.'
          : 'RIR 顶层官方分配国与实际 GeoIP 落地定位不一致，属于跨区宣告广播段。'
        : isEn
          ? 'BGP origin history shows rotating or recently reactivated announcements typical of leased blocks.'
          : 'BGP 宣告历史呈现频繁换手或沉寂段重新启用特征，常见于租赁流转 IP 段。';
    } else if (isTrueNativeIsp) {
      verdictTier = 'native_isp';
      verdictTone = 'ip-pill-ok';
      verdictLabel =
        asnUsage === 'MOBILE'
          ? isEn
            ? `Native Mobile Carrier (${rirCountry})`
            : `原生移动蜂窝网（${rirCountry}）`
          : asnUsage === 'ISP' && companyUsage === 'ISP'
            ? isEn
              ? `Native Dual-ISP Residential (${rirCountry})`
              : `原生双 ISP 家宽（${rirCountry}）`
            : isEn
              ? `Native Consumer ISP (${rirCountry})`
              : `原生宽带接入段（${rirCountry}）`;
      verdictTip = isEn
        ? 'RIR registration matches GeoIP, ASN/Org usage is consumer ISP/mobile, and no L3 proxy or commercial lease markers were found.'
        : 'RIR 顶层注册国与定位一致、运营与持有方均属宽带/蜂窝接入网，且未检出商业转租或同段高密代理特征。';
    } else if (isNativeMatch && rirCountry) {
      verdictTone = 'ip-pill-blue';
      verdictLabel = isEn
        ? `Native Allocated Subnet (${rirCountry})`
        : `原生分配网段（${rirCountry}）`;
      verdictTip = isEn
        ? 'RIR top-level allocation country matches operational GeoIP location.'
        : 'RIR 顶层分配国与实际定位一致（企宽、教育网或常规业务网段）。';
    }

    return {
      asn,
      org,
      hostname,
      timezone,
      bgpPrefix,
      moas,
      originAsns,
      rdapHandle,
      rirName,
      asDomain,
      asnCreated,
      anycastHits,
      anycastObservedFalse,
      lat,
      lon,
      accuracyKm,
      continent,
      postal,
      rirCountry,
      topGeoCountry,
      topGeoCount,
      totalGeoVoters,
      sortedVotes,
      bestCity,
      bestRegion,
      asnUsage,
      companyUsage,
      mobileVotes,
      botPct,
      humanPct,
      radarRange,
      scores,
      flagHits,
      isNativeMatch,
      isBroadcast,
      l3Tier,
      l3InfraType,
      l3ResProxy,
      l3ResScore,
      l3ResDays7d,
      l3ResDays30d,
      l3ResProviders,
      l3Operators,
      l3LeasedFrom,
      l3Exits24,
      l3AlwaysOn24,
      l3RoutingShape,
      l3RoutingOrigins,
      l3RoutingFirstSeen,
      l3RoutingCurrentSince,
      l3RiskReasons,
      rdapAllocType,
      rdapRegDate,
      rdapLastChanged,
      rdapLeaseHint,
      rdapLeaseIndicators,
      rpkiStatus,
      ripeFirstSeen,
      ripeFirstOrigin,
      ripeOriginChanged,
      ripePeersSeeing,
      ripeTotalPeers,
      ripeIrrSources,
      crowdsecRangeScore,
      ipapiOrgScoreRaw,
      verdictTier,
      verdictLabel,
      verdictTone,
      verdictTip,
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
      const isSelected = activeStack === key;

      tab.setAttribute('aria-selected', String(isSelected));
      tab.setAttribute('tabindex', isSelected ? '0' : '-1');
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
        chip.textContent =
          queryMode === 'custom'
            ? isEn
              ? 'No record'
              : '无此栈记录'
            : isEn
              ? 'Not connected'
              : '未连接';
      }
    });

    backSelfBtn.hidden = queryMode === 'self';
    const cur = states[activeStack];
    if (cur.status === 'ready' && cur.data) {
      const count = Object.keys(cur.data.sources || {}).length;
      probeMeta.textContent = isEn
        ? `${count} sources returned · ${cur.elapsedMs ?? 0} ms`
        : `已返回 ${count} 项数据源 · 耗时 ${cur.elapsedMs ?? 0} ms`;
    } else if (cur.status === 'loading') {
      probeMeta.textContent = isEn ? 'Probing target…' : '正在连接测试节点…';
    } else {
      probeMeta.textContent = isEn ? 'Unavailable' : '未就绪';
    }

    const curReady = cur.status === 'ready' && Boolean(cur.data);
    const anyReady =
      states.v4.status === 'ready' || states.v6.status === 'ready';
    exportPngBtn.disabled = !curReady;
    exportJsonBtn.disabled = !anyReady;
    copyReportBtn.disabled = !anyReady;
  }

  function renderProfileColumns(
    payload: SelfPayload,
    sum: ReturnType<typeof deriveSummary>,
  ): void {
    const regHtml = sum.rirCountry
      ? `<span class="ip-country-inline">${renderFlagHtml(sum.rirCountry, 14)}<span>${esc(`${countryName(sum.rirCountry)} (${sum.rirCountry})${sum.rirName ? ` · ${sum.rirName}` : ''}`)}</span></span>`
      : esc(sum.rirName || '-');

    const geoHtml = sum.topGeoCountry
      ? `<span class="ip-country-inline">${renderFlagHtml(sum.topGeoCountry, 14)}<span>${esc(`${countryName(sum.topGeoCountry)} (${sum.topGeoCountry})${sum.continent ? `, ${sum.continent}` : ''} · ${sum.topGeoCount}/${sum.totalGeoVoters}`)}</span></span>`
      : '<span class="data-missing mono">-</span>';

    const cityParts = [
      sum.bestCity,
      sum.bestRegion,
      masked ? undefined : sum.postal,
    ].filter(Boolean);
    const cityDisplay = cityParts.length > 0 ? cityParts.join(', ') : '-';

    let coordHtml = '<span class="data-missing mono">-</span>';
    if (sum.lat !== undefined && sum.lon !== undefined) {
      if (masked) {
        coordHtml = `<span class="data-missing">${esc(isEn ? 'Hidden while IP mask is active' : '已随 IP 打码隐藏精确坐标')}</span>`;
      } else {
        const dms = `${formatDms(sum.lat, 'N', 'S')}, ${formatDms(sum.lon, 'E', 'W')}`;
        const acc =
          sum.accuracyKm !== undefined ? ` (±${sum.accuracyKm} km)` : '';
        const zoom = sum.accuracyKm && sum.accuracyKm > 200 ? 6 : 11;
        const mapHref = `https://www.google.com/maps/@${sum.lat},${sum.lon},${zoom}z`;
        const mapIcon = inlineIcons.googlemaps || '';
        coordHtml = `<span class="mono">${esc(dms + acc)}</span> <a class="ip-ext-link mono" href="${esc(mapHref)}" target="_blank" rel="noopener noreferrer">${mapIcon}<span>${esc(isEn ? 'Map ↗' : '地图 ↗')}</span></a>`;
      }
    }

    let allocBadge = '<span class="data-missing mono">-</span>';
    if (sum.verdictLabel) {
      const tipAttr = sum.verdictTip
        ? ` data-tip="${esc(sum.verdictTip)}"`
        : '';
      allocBadge = `<span class="ip-pill ${sum.verdictTone}"${tipAttr}>${esc(sum.verdictLabel)}</span>`;
    } else if (sum.isBroadcast) {
      allocBadge = `<span class="ip-pill ip-pill-warn">${esc(
        isEn
          ? `Broadcast IP (${sum.rirCountry} -> ${sum.topGeoCountry})`
          : `广播 IP（注册地 ${sum.rirCountry} → 定位 ${sum.topGeoCountry}）`,
      )}</span>`;
    } else if (sum.isNativeMatch) {
      allocBadge = `<span class="ip-pill ip-pill-ok">${esc(
        isEn
          ? `Native IP (${sum.rirCountry} matches GeoIP)`
          : `原生 IP（注册地与定位均为 ${sum.rirCountry}）`,
      )}</span>`;
    }

    const rdapDates: string[] = [];
    if (sum.rdapRegDate) {
      rdapDates.push(
        isEn ? `Reg ${sum.rdapRegDate}` : `分配 ${sum.rdapRegDate}`,
      );
    }
    if (sum.rdapLastChanged) {
      rdapDates.push(
        isEn ? `Updated ${sum.rdapLastChanged}` : `变更 ${sum.rdapLastChanged}`,
      );
    }

    basicDl.innerHTML = `
      <div class="ip-dl-row">
        <dt>${esc(isEn ? 'ASN & Org' : '自治系统与组织')}</dt>
        <dd class="mono">${sum.asn ? `<strong>AS${sum.asn}</strong>` : '-'}${sum.org ? ` · ${esc(sum.org)}` : ''}</dd>
      </div>
      <div class="ip-dl-row">
        <dt>${esc(isEn ? 'RIR Registration' : 'RIR 注册地')}</dt>
        <dd>${regHtml}${rdapDates.length > 0 ? ` <span class="data-missing mono">(${esc(rdapDates.join(' · '))})</span>` : ''}</dd>
      </div>
      <div class="ip-dl-row">
        <dt>${esc(isEn ? 'GeoIP Consensus' : '定位共识')}</dt>
        <dd>${geoHtml}</dd>
      </div>
      <div class="ip-dl-row">
        <dt>${esc(isEn ? 'City / Region' : '城市与州省')}</dt>
        <dd>${esc(cityDisplay)}</dd>
      </div>
      <div class="ip-dl-row">
        <dt>${esc(isEn ? 'Timezone' : '时区')}</dt>
        <dd class="mono">${esc(sum.timezone || '-')}</dd>
      </div>
      <div class="ip-dl-row">
        <dt>${esc(isEn ? 'Coordinates' : '坐标与精度半径')}</dt>
        <dd>${coordHtml}</dd>
      </div>
      <div class="ip-dl-row">
        <dt>${esc(isEn ? 'Network Verdict' : '网段定性结论')}</dt>
        <dd>${allocBadge}</dd>
      </div>
    `;

    const ptrDisplay = sum.hostname
      ? masked
        ? maskHostname(sum.hostname, payload.ip)
        : sum.hostname
      : '-';

    const prefixDisplay = sum.bgpPrefix
      ? masked
        ? maskPrefix(sum.bgpPrefix)
        : sum.bgpPrefix
      : '-';

    const moasTip = isEn
      ? 'Multiple Origin AS (MOAS): more than one autonomous system announces this BGP prefix.'
      : 'MOAS 多源宣告冲突：当前 BGP 前缀同时由多个不同自治系统在公网路由表中起源宣告。';
    const moasHtml = sum.moas
      ? ` <span class="ip-pill ip-pill-warn mono" data-tip="${esc(moasTip)}">${esc(
          isEn
            ? `MOAS (${sum.originAsns.map((n) => `AS${n}`).join(', ')})`
            : `多源宣告冲突 (${sum.originAsns.map((n) => `AS${n}`).join(', ')})`,
        )}</span>`
      : '';

    const handleHtml =
      !masked && sum.rdapHandle
        ? ` <span class="data-missing mono">(${esc(sum.rdapHandle)})</span>`
        : '';

    const asnCreatedStr = sum.asnCreated
      ? `${sum.asnCreated}${sum.rirName ? ` · ${sum.rirName}` : ''}`
      : '-';

    let anycastHtml = '<span class="data-missing mono">-</span>';
    if (sum.anycastHits.length > 0) {
      anycastHtml = `<span class="ip-pill ip-pill-teal">${esc(
        isEn
          ? `Yes (${sum.anycastHits.join(', ')})`
          : `是（${sum.anycastHits.join('、')}）`,
      )}</span>`;
    } else if (sum.anycastObservedFalse) {
      anycastHtml = esc(isEn ? 'No (Unicast)' : '否（单播 Unicast）');
    }

    let mobileHtml = '<span class="data-missing mono">-</span>';
    if (sum.mobileVotes.length > 0) {
      const yesCount = sum.mobileVotes.filter((v) => v.isMobile).length;
      const dots = sum.mobileVotes
        .map(
          (v) =>
            `<span class="ip-vote-seg ${v.isMobile ? 'ip-vote-seg-yes' : 'ip-vote-seg-no'}" tabindex="0" data-tip="${esc(`${v.label}: ${v.isMobile ? (isEn ? 'MOBILE carrier' : '判定移动蜂窝网') : isEn ? 'Non-mobile' : '非移动蜂窝网'}`)}"></span>`,
        )
        .join('');
      mobileHtml = `<span class="ip-vote-dots">${dots}</span> <span class="mono">${yesCount} / ${sum.mobileVotes.length} ${esc(isEn ? 'databases' : '家判移动网')}</span>`;
    }

    let radarHtml = '<span class="data-missing mono">-</span>';
    if (sum.botPct !== undefined && sum.humanPct !== undefined) {
      const bW = Math.max(0, Math.min(100, sum.botPct));
      const hW = Math.max(0, 100 - bW);
      const tone =
        sum.botPct >= 45
          ? 'ip-pill-danger'
          : sum.botPct >= 20
            ? 'ip-pill-warn'
            : 'ip-pill-ok';
      radarHtml = `
        <span class="ip-bot-bar-wrap">
          <span class="ip-bot-bar" aria-hidden="true">
            <span class="ip-bot-seg-bot" style="width:${bW.toFixed(1)}%"></span>
            <span class="ip-bot-seg-human" style="width:${hW.toFixed(1)}%"></span>
          </span>
          <span class="ip-pill ${tone} mono">${esc(
            isEn
              ? `Bot ${sum.botPct.toFixed(1)}% / Human ${sum.humanPct.toFixed(1)}% (${sum.radarRange})`
              : `机器人 ${sum.botPct.toFixed(1)}% / 人类 ${sum.humanPct.toFixed(1)}%（近 ${sum.radarRange}）`,
          )}</span>
        </span>
      `;
    }

    // RPKI ROA validation status
    let rpkiHtml = '<span class="data-missing mono">-</span>';
    if (sum.rpkiStatus === 'valid') {
      rpkiHtml = `<span class="ip-pill ip-pill-ok mono" data-tip="${esc(
        isEn
          ? 'Route Origin Authorization (ROA) cryptographic signature is valid for this BGP prefix and origin ASN.'
          : '当前 BGP 前缀与起源 ASN 通过 RPKI ROA 路由起源加密签名校验。',
      )}">${esc(isEn ? 'Valid (ROA Verified)' : 'Valid · ROA 签名有效')}</span>`;
    } else if (sum.rpkiStatus === 'invalid') {
      rpkiHtml = `<span class="ip-pill ip-pill-danger mono" data-tip="${esc(
        isEn
          ? 'BGP announcement conflicts with published RPKI ROA (origin ASN or prefix length mismatch).'
          : '当前 BGP 宣告与已签发的 RPKI ROA 不符（起源 ASN 或前缀长度冲突），可能被严格运营商丢弃。',
      )}">${esc(isEn ? 'Invalid (ROA Conflict)' : 'Invalid · ROA 签名冲突')}</span>`;
    } else if (sum.rpkiStatus) {
      rpkiHtml = `<span class="ip-pill ip-pill-neutral mono">${esc(
        isEn ? 'Unknown (No ROA)' : 'Unknown · 未签发 ROA',
      )}</span>`;
    }

    // BGP routing stability & first-seen history
    const bgpHistParts: string[] = [];
    if (sum.l3RoutingShape) {
      const shapeLow = sum.l3RoutingShape.toLowerCase();
      const shapeTone =
        shapeLow === 'stable'
          ? 'ip-pill-ok'
          : shapeLow === 'rotating' || shapeLow === 'reactivated'
            ? 'ip-pill-warn'
            : 'ip-pill-neutral';
      const shapeText =
        shapeLow === 'stable'
          ? isEn
            ? 'Stable'
            : '路由稳定'
          : shapeLow === 'rotating'
            ? isEn
              ? 'Rotating'
              : '频繁换手'
            : shapeLow === 'reactivated'
              ? isEn
                ? 'Reactivated'
                : '沉寂重启用'
              : sum.l3RoutingShape;
      bgpHistParts.push(
        `<span class="ip-pill ${shapeTone} mono">${esc(shapeText)}</span>`,
      );
    }
    const firstSeen = sum.ripeFirstSeen || sum.l3RoutingFirstSeen;
    if (firstSeen) {
      bgpHistParts.push(
        `<span class="mono">${esc(isEn ? `First seen ${firstSeen}` : `首见 ${firstSeen}`)}</span>`,
      );
    }
    if (sum.l3RoutingCurrentSince) {
      bgpHistParts.push(
        `<span class="mono">${esc(isEn ? `Current origin since ${sum.l3RoutingCurrentSince}` : `现起源自 ${sum.l3RoutingCurrentSince}`)}</span>`,
      );
    }
    if (sum.ripeOriginChanged && sum.ripeFirstOrigin) {
      bgpHistParts.push(
        `<span class="ip-pill ip-pill-warn mono">${esc(
          isEn
            ? `Prev AS${sum.ripeFirstOrigin}`
            : `曾由 AS${sum.ripeFirstOrigin} 宣告`,
        )}</span>`,
      );
    } else if (
      typeof sum.l3RoutingOrigins === 'number' &&
      sum.l3RoutingOrigins > 1
    ) {
      bgpHistParts.push(
        `<span class="data-missing mono">${esc(
          isEn
            ? `${sum.l3RoutingOrigins} historical origins`
            : `历史经手 ${sum.l3RoutingOrigins} 个 AS`,
        )}</span>`,
      );
    }
    if (
      typeof sum.ripePeersSeeing === 'number' &&
      typeof sum.ripeTotalPeers === 'number'
    ) {
      bgpHistParts.push(
        `<span class="data-missing mono" data-tip="${esc(
          isEn
            ? 'RIPE RIS global BGP route-collector peers observing this prefix'
            : 'RIPE RIS 全球 BGP 路由采集器可见节点数',
        )}">RIS ${sum.ripePeersSeeing}/${sum.ripeTotalPeers}</span>`,
      );
    }
    const bgpHistHtml =
      bgpHistParts.length > 0
        ? bgpHistParts.join(' ')
        : '<span class="data-missing mono">-</span>';

    // Lease chain, sub-allocation & commercial proxy operators
    const leaseParts: string[] = [];
    if (sum.rdapAllocType) {
      const allocUp = sum.rdapAllocType.toUpperCase();
      const isSub = allocUp.includes('SUB-ALLOCATED') || sum.rdapLeaseHint;
      leaseParts.push(
        `<span class="ip-pill ${isSub ? 'ip-pill-warn' : 'ip-pill-neutral'} mono">${esc(sum.rdapAllocType)}</span>`,
      );
    }
    if (sum.l3Operators.length > 0) {
      leaseParts.push(
        `<span class="ip-pill ip-pill-warn">${esc(
          isEn
            ? `Operator: ${sum.l3Operators.join(', ')}`
            : `代理/服务商：${sum.l3Operators.join('、')}`,
        )}</span>`,
      );
    }
    if (sum.l3LeasedFrom.length > 0) {
      leaseParts.push(
        `<span class="ip-pill ip-pill-warn">${esc(
          isEn
            ? `Leased from: ${sum.l3LeasedFrom.join(', ')}`
            : `上游转租：${sum.l3LeasedFrom.join('、')}`,
        )}</span>`,
      );
    }
    if (sum.l3ResProviders.length > 0) {
      leaseParts.push(
        `<span class="ip-pill ip-pill-danger">${esc(
          isEn
            ? `Proxy Pool: ${sum.l3ResProviders.join(', ')}`
            : `家宽代理池：${sum.l3ResProviders.join('、')}`,
        )}</span>`,
      );
    } else if (sum.rdapLeaseHint && sum.rdapLeaseIndicators.length > 0) {
      leaseParts.push(
        `<span class="ip-pill ip-pill-warn mono">${esc(
          `RDAP: ${sum.rdapLeaseIndicators.join(', ')}`,
        )}</span>`,
      );
    }
    if (
      leaseParts.length === 1 &&
      sum.rdapAllocType &&
      !sum.rdapLeaseHint &&
      sum.l3InfraType === 'residential'
    ) {
      leaseParts.push(
        `<span class="data-missing">${esc(
          isEn ? 'No lease markers' : '未见商业转租标记',
        )}</span>`,
      );
    }
    const leaseHtml =
      leaseParts.length > 0
        ? leaseParts.join(' ')
        : '<span class="data-missing mono">-</span>';

    // /24 neighborhood purity & proxy exit density
    const hoodParts: string[] = [];
    if (typeof sum.l3Exits24 === 'number') {
      const exits = sum.l3Exits24;
      const ao = sum.l3AlwaysOn24 ?? 0;
      const tone =
        exits >= 20
          ? 'ip-pill-danger'
          : exits >= 5
            ? 'ip-pill-warn'
            : exits === 0
              ? 'ip-pill-ok'
              : 'ip-pill-blue';
      const txt =
        exits === 0
          ? isEn
            ? '0 active proxies in /24'
            : '同 /24 活跃代理 0 个'
          : isEn
            ? `${exits} proxy exits in /24 (${ao} always-on)`
            : `同 /24 检出 ${exits} 个代理节点${ao > 0 ? `（常驻 ${ao}）` : ''}`;
      hoodParts.push(`<span class="ip-pill ${tone} mono">${esc(txt)}</span>`);
    }
    if (typeof sum.crowdsecRangeScore === 'number') {
      const rs = sum.crowdsecRangeScore;
      const rsTone =
        rs >= 4 ? 'ip-pill-danger' : rs >= 2 ? 'ip-pill-warn' : 'ip-pill-ok';
      hoodParts.push(
        `<span class="ip-pill ${rsTone} mono">CrowdSec /24: ${rs}/5</span>`,
      );
    }
    if (sum.ipapiOrgScoreRaw) {
      hoodParts.push(
        `<span class="data-missing mono">Org ${esc(sum.ipapiOrgScoreRaw)}</span>`,
      );
    }
    const hoodHtml =
      hoodParts.length > 0
        ? hoodParts.join(' ')
        : '<span class="data-missing mono">-</span>';

    routingDl.innerHTML = `
      <div class="ip-dl-row">
        <dt>${esc(isEn ? 'Reverse DNS (PTR)' : '反向解析 (PTR)')}</dt>
        <dd class="mono">${esc(ptrDisplay)}</dd>
      </div>
      <div class="ip-dl-row">
        <dt>${esc(isEn ? 'BGP Prefix' : 'BGP 宣告前缀')}</dt>
        <dd class="mono">${esc(prefixDisplay)}${moasHtml}${handleHtml}</dd>
      </div>
      <div class="ip-dl-row">
        <dt>${esc(isEn ? 'RPKI Signature' : 'RPKI 路由签名')}</dt>
        <dd>${rpkiHtml}</dd>
      </div>
      <div class="ip-dl-row">
        <dt>${esc(isEn ? 'BGP History' : 'BGP 路由历史')}</dt>
        <dd>${bgpHistHtml}</dd>
      </div>
      <div class="ip-dl-row">
        <dt>${esc(isEn ? 'Lease & Operators' : '分配与转租线索')}</dt>
        <dd>${leaseHtml}</dd>
      </div>
      <div class="ip-dl-row">
        <dt>${esc(isEn ? '/24 Neighborhood' : '同 /24 邻里纯净度')}</dt>
        <dd>${hoodHtml}</dd>
      </div>
      <div class="ip-dl-row">
        <dt>${esc(isEn ? 'AS Domain / Created' : 'AS 域名与注册')}</dt>
        <dd class="mono">${esc([sum.asDomain, asnCreatedStr !== '-' ? asnCreatedStr : ''].filter(Boolean).join(' · ') || '-')}</dd>
      </div>
      <div class="ip-dl-row">
        <dt>${esc(isEn ? 'Anycast / Mobile' : '任播与蜂窝属性')}</dt>
        <dd>${anycastHtml} ${sum.mobileVotes.length > 0 ? mobileHtml : ''}</dd>
      </div>
      <div class="ip-dl-row">
        <dt>${esc(isEn ? 'ASN Bot Traffic' : 'ASN 机器人流量')}</dt>
        <dd>${radarHtml}</dd>
      </div>
    `;
  }

  function renderClientSelfCheck(
    st: StackState,
    sum: ReturnType<typeof deriveSummary>,
  ): void {
    if (queryMode !== 'self' || st.status !== 'ready' || !st.data) {
      clientCheckSection.hidden = true;
      return;
    }
    clientCheckSection.hidden = false;

    const payload = st.data;
    const ctx = payload.client_context || {};
    let warnCount = 0;

    // 1. WebRTC Local STUN Bypass Leak Check
    const knownExitSet = new Set<string>();
    if (states.v4.data?.ip) {
      knownExitSet.add(canonicalizeIpForCompare(states.v4.data.ip));
    }
    if (states.v6.data?.ip) {
      knownExitSet.add(canonicalizeIpForCompare(states.v6.data.ip));
    }
    let rtcBadge = '';
    let rtcVal = '';
    let rtcNote = '';
    if (webRtc.status === 'checking') {
      rtcBadge = `<span class="ip-pill ip-pill-neutral mono">${esc(isEn ? 'Probing STUN…' : '正在探测 STUN…')}</span>`;
      rtcVal = esc(
        isEn
          ? 'Gathering local ICE candidates…'
          : '正在本地收集浏览器 WebRTC 候选地址…',
      );
      rtcNote = esc(
        isEn
          ? 'Checks whether UDP STUN bypasses your HTTP/TUN proxy.'
          : '检测浏览器 UDP STUN 是否绕过代理直接暴露真实宽带公网 IP。',
      );
    } else if (!webRtc.supported) {
      rtcBadge = `<span class="ip-pill ip-pill-ok">${esc(isEn ? 'WebRTC Disabled' : '已禁用 WebRTC')}</span>`;
      rtcVal = esc(
        isEn
          ? 'RTCPeerConnection blocked by browser privacy settings'
          : '浏览器隐私设置或扩展已屏蔽 RTCPeerConnection',
      );
      rtcNote = esc(
        isEn ? 'Zero UDP candidate exposure.' : '无任何 UDP 旁路泄漏风险。',
      );
    } else if (webRtc.publicIps.length === 0) {
      rtcBadge = `<span class="ip-pill ip-pill-ok">${esc(isEn ? 'No Public IP Exposed' : '无公网 IP 暴露')}</span>`;
      rtcVal = esc(
        webRtc.hasMdns
          ? isEn
            ? 'mDNS (.local) obfuscated · 0 public STUN IPs'
            : '仅返回 mDNS (.local) 混淆地址 · 未暴露公网 IP'
          : isEn
            ? 'No public STUN candidates returned'
            : 'STUN 未返回任何公网候选 IP（UDP 已拦截或代理托管）',
      );
      rtcNote = esc(
        isEn
          ? 'Browser did not leak any underlying ISP address over WebRTC.'
          : '浏览器未通过 WebRTC 暴露底层真实网络地址。',
      );
    } else {
      const leakedIps = webRtc.publicIps.filter(
        (ip) => !knownExitSet.has(canonicalizeIpForCompare(ip)),
      );
      const fmtList = (ips: string[]) =>
        ips.map((ip) => (masked ? maskIpAddress(ip) : ip)).join(', ');
      if (leakedIps.length > 0) {
        warnCount += 1;
        rtcBadge = `<span class="ip-pill ip-pill-danger">${esc(isEn ? 'Leak Detected' : '检出旁路泄漏')}</span>`;
        rtcVal = `<span class="mono">${esc(fmtList(leakedIps))}</span>`;
        rtcNote = esc(
          isEn
            ? 'WebRTC UDP discovered a public IP different from your HTTP exit IP. Enable TUN/UDP proxy or disable WebRTC.'
            : 'WebRTC 探测到与当前网页出口不一致的公网 IP（常见于仅代理 TCP 未接管 UDP），高风控站点可借此看穿真实位置。',
        );
      } else {
        rtcBadge = `<span class="ip-pill ip-pill-ok">${esc(isEn ? 'Matches Exit IP' : '与出口一致')}</span>`;
        rtcVal = `<span class="mono">${esc(fmtList(webRtc.publicIps))}</span>`;
        rtcNote = esc(
          isEn
            ? 'UDP STUN egress matches your observed HTTP exit IP.'
            : 'UDP STUN 出口与当前 HTTP 访问出口完全一致，无分流穿帮。',
        );
      }
    }

    // 2. Browser Intl Timezone & Locale vs Exit GeoIP
    const browserTz = Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
    const browserLang = navigator.language || '-';
    const ipTz = sum.timezone;
    let tzBadge = '';
    let tzNote = '';
    if (!ipTz) {
      tzBadge = `<span class="ip-pill ip-pill-neutral mono">${esc(isEn ? 'No IP Timezone' : '待比对')}</span>`;
      tzNote = esc(
        isEn
          ? `Browser reports ${browserTz} (${browserLang}).`
          : `当前浏览器上报时区 ${browserTz}，语言 ${browserLang}。`,
      );
    } else if (browserTz.toLowerCase() === ipTz.toLowerCase()) {
      tzBadge = `<span class="ip-pill ip-pill-ok">${esc(isEn ? 'Exact Match' : '时区完全一致')}</span>`;
      tzNote = esc(
        isEn
          ? `Browser Intl timezone matches exit IP location (${ipTz}) · Lang ${browserLang}.`
          : `浏览器时区与出口 IP 归属地时区一致（语言 ${browserLang}）。`,
      );
    } else {
      const bOff = getTimezoneOffsetMinutes(browserTz);
      const ipOff = getTimezoneOffsetMinutes(ipTz);
      if (bOff !== undefined && ipOff !== undefined && bOff === ipOff) {
        tzBadge = `<span class="ip-pill ip-pill-blue">${esc(isEn ? 'Same UTC Offset' : '同 UTC 时区偏移')}</span>`;
        tzNote = esc(
          isEn
            ? `Same UTC offset, different IANA ID (${browserTz} vs ${ipTz}). Strict anti-fraud scripts inspect exact IANA zone names.`
            : `UTC 小时偏移相同，但时区标识不同（本机 ${browserTz} vs 出口 ${ipTz}）；严苛指纹风控会比对精确 IANA 时区名。`,
        );
      } else {
        warnCount += 1;
        tzBadge = `<span class="ip-pill ip-pill-warn">${esc(isEn ? 'Timezone Mismatch' : '跨时区不一致')}</span>`;
        tzNote = esc(
          isEn
            ? `Browser exposes ${browserTz} (${browserLang}) while exit IP sits in ${ipTz}. Anti-bot & payment checks flag cross-continent timezone drift.`
            : `浏览器暴露本地时区 ${browserTz}（${browserLang}），但出口 IP 位于 ${ipTz}；发卡/注册等风控脚本常借此判定代理跨区。`,
        );
      }
    }
    const tzVal = `<span class="mono">${esc(browserTz)}</span> <span class="data-missing">vs</span> <span class="mono">${esc(ipTz || '-')}</span>`;

    // 3. Warm HTTP RTT vs Edge TCP Handshake RTT
    const clientRtt = st.httpRttMs;
    const edgeTcpRtt =
      typeof ctx.edge_tcp_rtt_ms === 'number' ? ctx.edge_tcp_rtt_ms : undefined;
    const srvMs =
      typeof ctx.server_processing_ms === 'number'
        ? Math.round(ctx.server_processing_ms)
        : undefined;
    let rttBadge = '';
    let rttVal = '';
    let rttNote = '';
    if (clientRtt !== undefined && edgeTcpRtt !== undefined) {
      const delta = Math.round(clientRtt - edgeTcpRtt);
      const tunnelSuspected = delta >= 60 && clientRtt > edgeTcpRtt * 2.2;
      if (tunnelSuspected) {
        warnCount += 1;
        rttBadge = `<span class="ip-pill ip-pill-warn mono">+${delta} ms ${esc(isEn ? 'Tunnel Delta' : '隧道时延差')}</span>`;
        rttNote = esc(
          isEn
            ? 'End-to-end browser HTTP RTT is much higher than edge TCP handshake RTT from the exit IP, indicating a multi-hop proxy tunnel.'
            : '浏览器端到端 HTTP 往返显著高于出口 IP 到网关的底层 TCP 握手时延，呈现典型的中转/代理隧道特征。',
        );
      } else {
        rttBadge = `<span class="ip-pill ip-pill-ok mono">${esc(isEn ? 'Consistent RTT' : '端边时延吻合')}</span>`;
        rttNote = esc(
          isEn
            ? 'End-to-end HTTP RTT aligns closely with edge TCP handshake latency.'
            : '浏览器应用层往返时延与边缘底层 TCP 握手时延接近。',
        );
      }
      rttVal = `<span class="mono">HTTP ~${clientRtt} ms · Edge TCP ${edgeTcpRtt} ms</span>`;
    } else if (clientRtt !== undefined) {
      rttBadge = `<span class="ip-pill ip-pill-neutral mono">~${clientRtt} ms</span>`;
      rttVal = `<span class="mono">${esc(isEn ? `Net HTTP RTT ~${clientRtt} ms` : `客户端网络往返 ~${clientRtt} ms`)}${srvMs !== undefined ? ` · ${esc(isEn ? `Gateway ${srvMs} ms` : `网关聚合 ${srvMs} ms`)}` : ''}</span>`;
      rttNote = esc(
        isEn
          ? 'Measured over warm keep-alive connection excluding PoW & gateway aggregation time.'
          : '基于复用连接扣除本地 PoW 计算与网关聚合耗时后的纯网络往返估算值。',
      );
    } else {
      rttBadge = `<span class="ip-pill ip-pill-neutral mono">-</span>`;
      rttVal = '<span class="data-missing mono">-</span>';
      rttNote = '';
    }

    // 4. Platform OS, Dual-Stack & TLS Fingerprint Context
    const runtimeOs = detectBrowserPlatformOs();
    const headerOs = ctx.ua_os;
    const osMismatch = Boolean(
      runtimeOs &&
      headerOs &&
      runtimeOs.toLowerCase() !== headerOs.toLowerCase(),
    );
    if (osMismatch) warnCount += 1;
    const bothStacksReady =
      states.v4.status === 'ready' && states.v6.status === 'ready';
    const envBadge = osMismatch
      ? `<span class="ip-pill ip-pill-warn">${esc(isEn ? 'UA / OS Mismatch' : 'UA 与系统不符')}</span>`
      : `<span class="ip-pill ip-pill-ok">${esc(bothStacksReady ? (isEn ? 'Dual-Stack OK' : '双栈正常') : isEn ? 'Consistent' : '环境一致')}</span>`;
    const envParts: string[] = [];
    if (runtimeOs || headerOs) {
      envParts.push(
        runtimeOs && headerOs && runtimeOs !== headerOs
          ? `JS:${runtimeOs} / UA:${headerOs}`
          : `${runtimeOs || headerOs}`,
      );
    }
    if (ctx.http_version) envParts.push(`HTTP/${ctx.http_version}`);
    if (ctx.tls_protocol) envParts.push(ctx.tls_protocol);
    if (ctx.tls_ja4) envParts.push(`JA4:${ctx.tls_ja4}`);
    envParts.push(
      bothStacksReady
        ? isEn
          ? 'IPv4 + IPv6'
          : 'IPv4 + IPv6 双栈'
        : payload.family.toUpperCase(),
    );
    const envVal = `<span class="mono">${esc(envParts.join(' · '))}</span>`;
    const envNote = osMismatch
      ? esc(
          isEn
            ? `Navigator platform (${runtimeOs}) conflicts with HTTP User-Agent OS (${headerOs}), often caused by UA spoofing extensions.`
            : `浏览器 JS 运行平台（${runtimeOs}）与 HTTP 请求头 UA 系统（${headerOs}）冲突，常见于伪装 UA 插件，易触发盾验证。`,
        )
      : esc(
          isEn
            ? 'Client runtime platform matches HTTP User-Agent header.'
            : '浏览器运行平台与 HTTP User-Agent 声明一致。',
        );

    clientSummaryPill.className = `ip-pill mono ${warnCount > 0 ? 'ip-pill-warn' : 'ip-pill-ok'}`;
    clientSummaryPill.textContent =
      warnCount > 0
        ? isEn
          ? `${warnCount} environment mismatch${warnCount > 1 ? 'es' : ''} found`
          : `发现 ${warnCount} 项环境暴露/穿帮提示`
        : isEn
          ? 'No local leak or mismatch found'
          : '未见本地泄漏或环境穿帮';

    clientGrid.innerHTML = `
      <div class="panel ip-client-card">
        <div class="ip-client-card-head">
          <span class="ip-client-card-title">${esc(isEn ? 'WebRTC UDP Leak Check' : 'WebRTC 真实 IP 泄漏自检')}</span>
          ${rtcBadge}
        </div>
        <div class="ip-client-card-val">${rtcVal}</div>
        <p class="ip-client-card-note">${rtcNote}</p>
      </div>
      <div class="panel ip-client-card">
        <div class="ip-client-card-head">
          <span class="ip-client-card-title">${esc(isEn ? 'Timezone & Locale Match' : '时区与语言环境一致性')}</span>
          ${tzBadge}
        </div>
        <div class="ip-client-card-val">${tzVal}</div>
        <p class="ip-client-card-note">${tzNote}</p>
      </div>
      <div class="panel ip-client-card">
        <div class="ip-client-card-head">
          <span class="ip-client-card-title">${esc(isEn ? 'Network Round-Trip (RTT)' : '网络往返与隧道时延')}</span>
          ${rttBadge}
        </div>
        <div class="ip-client-card-val">${rttVal}</div>
        ${rttNote ? `<p class="ip-client-card-note">${rttNote}</p>` : ''}
      </div>
      <div class="panel ip-client-card">
        <div class="ip-client-card-head">
          <span class="ip-client-card-title">${esc(isEn ? 'Platform & Protocol Context' : '系统环境与协议上下文')}</span>
          ${envBadge}
        </div>
        <div class="ip-client-card-val">${envVal}</div>
        <p class="ip-client-card-note">${envNote}</p>
      </div>
    `;
  }

  function renderDualIspMatrix(payload: SelfPayload): void {
    const s = payload.sources || {};
    const asnCells: string[] = [];
    const orgCells: string[] = [];
    let dualIspPairs = 0;
    let dualBothIsp = 0;
    let hostingCount = 0;
    let l3ProxyLabel = '';

    for (const { id, label } of DUAL_ISP_SOURCES) {
      const rec = s[id];
      const uAsn = normalizeUsageUpper(rec?.asn_usage);
      let uOrg = normalizeUsageUpper(rec?.company_usage);
      let rawOrgDisplay: string = String(rec?.company_usage ?? uOrg);

      if (id === 'layer3intel' && rec) {
        const infra =
          typeof rec.metadata?.infra_type === 'string'
            ? rec.metadata.infra_type.toLowerCase()
            : '';
        const isResProxy = rec.metadata?.is_residential_proxy === true;
        if (isResProxy || infra === 'residential_proxy') {
          uOrg = 'RES_PROXY';
          rawOrgDisplay = infra || 'residential_proxy';
          l3ProxyLabel = 'RES_PROXY';
        } else if (infra === 'isp_proxy') {
          uOrg = 'ISP_PROXY';
          rawOrgDisplay = 'isp_proxy';
          l3ProxyLabel = 'ISP_PROXY';
        } else if (infra === 'datacenter_proxy') {
          uOrg = 'DC_PROXY';
          rawOrgDisplay = 'datacenter_proxy';
          l3ProxyLabel = 'DC_PROXY';
        } else if (infra === 'corporate_proxy') {
          uOrg = 'CORP_PROXY';
          rawOrgDisplay = 'corporate_proxy';
          l3ProxyLabel = 'CORP_PROXY';
        } else if (infra === 'relay') {
          uOrg = 'RELAY';
          rawOrgDisplay = 'relay';
          l3ProxyLabel = 'RELAY';
        }
      }

      const asnTip =
        uAsn !== '-'
          ? isEn
            ? `${label} · ASN operator usage (raw: ${rec?.asn_usage ?? uAsn})`
            : `${label} · 自治系统运营方属性（原始值：${rec?.asn_usage ?? uAsn}）`
          : undefined;
      const orgTip =
        uOrg !== '-'
          ? isEn
            ? `${label} · Netblock / role classification (raw: ${rawOrgDisplay})`
            : `${label} · 网段实际角色与持有方属性（原始值：${rawOrgDisplay}）`
          : undefined;
      asnCells.push(`<td>${renderUsageBadge(uAsn, asnTip)}</td>`);
      orgCells.push(`<td>${renderUsageBadge(uOrg, orgTip)}</td>`);
      if (uAsn !== '-' && uOrg !== '-') {
        dualIspPairs += 1;
        if (uAsn === 'ISP' && uOrg === 'ISP') dualBothIsp += 1;
      }
      if (uAsn === 'HOSTING' || uOrg === 'HOSTING' || uOrg === 'DC_PROXY') {
        hostingCount += 1;
      }
    }

    usageTbody.innerHTML = `
      <tr>
        <td class="ip-matrix-dim">${esc(isEn ? 'ASN Usage' : '使用类型 (ASN)')}</td>
        ${asnCells.join('')}
      </tr>
      <tr>
        <td class="ip-matrix-dim">${esc(isEn ? 'Company / Role' : '公司/网段角色')}</td>
        ${orgCells.join('')}
      </tr>
    `;

    dualIspSummary.hidden = false;
    if (l3ProxyLabel && dualBothIsp > 0) {
      dualIspSummary.className = 'ip-pill ip-pill-warn mono';
      dualIspSummary.textContent = isEn
        ? `Leased / Proxy ISP (${dualBothIsp} Dual-ISP · Layer3 ${l3ProxyLabel})`
        : `伪家宽 / 转租代理预警（${dualBothIsp} 家标双 ISP · Layer3 判 ${l3ProxyLabel}）`;
    } else if (dualBothIsp > 0 && hostingCount === 0 && !l3ProxyLabel) {
      dualIspSummary.className = 'ip-pill ip-pill-ok mono';
      dualIspSummary.textContent = isEn
        ? `Dual-ISP Residential (${dualBothIsp}/${dualIspPairs})`
        : `双 ISP 家宽（${dualBothIsp}/${dualIspPairs} 家双字段库一致）`;
    } else if (dualBothIsp > 0 && hostingCount > 0) {
      dualIspSummary.className = 'ip-pill ip-pill-warn mono';
      dualIspSummary.textContent = isEn
        ? `Mixed ISP / HOSTING (${dualBothIsp} ISP · ${hostingCount} HOSTING)`
        : `家宽与机房判定分歧（${dualBothIsp} 家双 ISP · ${hostingCount} 家判机房）`;
    } else if (hostingCount > 0 || l3ProxyLabel) {
      dualIspSummary.className = 'ip-pill ip-pill-warn mono';
      dualIspSummary.textContent = isEn
        ? `Datacenter / Proxy (${hostingCount} HOSTING${l3ProxyLabel ? ` · ${l3ProxyLabel}` : ''})`
        : `机房或代理网段（${hostingCount} 家判机房${l3ProxyLabel ? ` · ${l3ProxyLabel}` : ''}）`;
    } else {
      dualIspSummary.className = 'ip-pill ip-pill-neutral mono';
      dualIspSummary.textContent = isEn ? 'Standard Network' : '常规网络属性';
    }
  }

  function renderGeoTable(
    payload: SelfPayload,
    sum: ReturnType<typeof deriveSummary>,
  ): void {
    const degraded = payload.degraded || {};
    const geoRowsHtml: string[] = [];

    if (sum.topGeoCountry && sum.totalGeoVoters > 0) {
      geoConsensus.hidden = false;
      geoConsensus.className = `ip-pill mono ${sum.topGeoCount === sum.totalGeoVoters ? 'ip-pill-ok' : 'ip-pill-warn'}`;
      const labelTxt = isEn
        ? `Majority GeoIP: ${sum.topGeoCountry} (${sum.topGeoCount}/${sum.totalGeoVoters})`
        : `多数派定位：${countryName(sum.topGeoCountry)} ${sum.topGeoCountry}（${sum.topGeoCount}/${sum.totalGeoVoters} 家）`;
      geoConsensus.innerHTML = `<span class="ip-country-inline">${renderFlagHtml(sum.topGeoCountry, 13)}<span>${esc(labelTxt)}</span></span>`;
    } else {
      geoConsensus.hidden = true;
    }

    for (const { id, label } of GEO_SOURCES) {
      const rec = payload.sources[id];
      const deg = degraded[id];
      if (!rec && !deg) continue;

      if (!rec && deg) {
        const skipNote =
          deg === 'budget_exceeded'
            ? isEn
              ? '- (Quota protected)'
              : '-（配额保护跳过）'
            : '-';
        geoRowsHtml.push(`
          <tr>
            <td>${renderSourceLabel(id, label)}</td>
            <td class="data-missing mono">${esc(skipNote)}</td>
            <td class="data-missing mono">-</td>
            <td class="data-missing mono">-</td>
            <td class="data-missing mono">-</td>
          </tr>
        `);
        continue;
      }

      let regCellHtml = '<span class="data-missing">-</span>';
      if (rec.rir || rec.registered_country) {
        const rc = rec.registered_country?.toUpperCase();
        const textParts: string[] = [];
        if (rec.rir) textParts.push(rec.rir.toUpperCase());
        if (rc) textParts.push(`${countryName(rc)} (${rc})`);
        regCellHtml = `<span class="ip-country-inline">${rc ? renderFlagHtml(rc, 14) : ''}<span>${esc(textParts.join(' · '))}</span></span>`;
      }

      let geoCellHtml = '<span class="data-missing">-</span>';
      if (rec.geo_country) {
        const gc = rec.geo_country.toUpperCase();
        const place = [countryName(gc), rec.region, rec.city]
          .filter(Boolean)
          .join(' · ');
        geoCellHtml = `<span class="ip-country-inline">${renderFlagHtml(gc, 14)}<span>${esc(`${place} (${gc})`)}</span></span>`;
      }

      const usageVal = normalizeUsageUpper(rec.asn_usage || rec.company_usage);
      const holderParts: string[] = [];
      if (rec.asn) holderParts.push(`AS${rec.asn}`);
      if (rec.org) holderParts.push(rec.org);
      const holderCell = holderParts.length > 0 ? holderParts.join(' · ') : '-';

      geoRowsHtml.push(`
        <tr>
          <td>${renderSourceLabel(id, label)}</td>
          <td>${regCellHtml}</td>
          <td>${geoCellHtml}</td>
          <td>${renderUsageBadge(usageVal)}</td>
          <td>${holderCell === '-' ? '<span class="data-missing">-</span>' : esc(holderCell)}</td>
        </tr>
      `);
    }
    geoTbody.innerHTML =
      geoRowsHtml.join('') ||
      `<tr><td colspan="5" class="data-missing">-</td></tr>`;
  }

  function scoreToneVar(pct: number): string {
    if (pct >= 75) return 'var(--danger)';
    if (pct >= 35) return 'var(--warning)';
    return 'var(--success)';
  }

  function scoreTextInkVar(pct: number): string {
    if (pct >= 75) return 'var(--ip-danger-ink)';
    if (pct >= 35) return 'var(--ip-warn-ink)';
    return 'var(--ip-ok-ink)';
  }

  function renderScoreBars(payload: SelfPayload): void {
    const s = payload.sources || {};
    const bars: Array<{
      name: string;
      scope: string;
      pct: number;
      label: string;
    }> = [];

    const pushSimple = (
      id: string,
      name: string,
      scope: string,
      suffix = '',
    ) => {
      const sc = s[id]?.score;
      if (!sc || sc.max <= 0) return;
      const pct = Math.round((sc.score / sc.max) * 100);
      bars.push({
        name,
        scope,
        pct,
        label: `${sc.score}${suffix}`,
      });
    };

    pushSimple('layer3intel', 'Layer3 Intel', 'IP', ' / 100');
    if (typeof s.layer3intel?.metadata?.residential_proxy_score === 'number') {
      const rpScore = s.layer3intel.metadata.residential_proxy_score;
      bars.push({
        name: 'Layer3 ResProxy',
        scope: 'IP',
        pct: Math.max(0, Math.min(100, rpScore)),
        label: `${rpScore} / 100`,
      });
    }
    pushSimple('scamalytics', 'Scamalytics', 'IP', ' / 100');
    pushSimple('ipqs', 'IPQualityScore', 'IP', ' / 100');

    const ipapi = s.ipapi_is;
    if (ipapi) {
      const compPct = ipapi.metadata?.company_score;
      const compRaw = ipapi.metadata?.company_score_raw;
      const asnPct = ipapi.metadata?.asn_score;
      const asnRaw = ipapi.metadata?.asn_score_raw;
      if (typeof compPct === 'number') {
        bars.push({
          name: 'ipapi.is',
          scope: 'Org',
          pct: compPct,
          label: typeof compRaw === 'string' ? compRaw : `${compPct}%`,
        });
      }
      if (typeof asnPct === 'number') {
        bars.push({
          name: 'ipapi.is',
          scope: 'ASN',
          pct: asnPct,
          label: typeof asnRaw === 'string' ? asnRaw : `${asnPct}%`,
        });
      } else if (typeof compPct !== 'number' && ipapi.score) {
        pushSimple('ipapi_is', 'ipapi.is', 'ASN', '%');
      }
    }

    pushSimple('abuseipdb', 'AbuseIPDB', 'IP', '%');
    pushSimple('ip2location', 'IP2Location', 'IP', ' / 100');
    pushSimple('proxycheck', 'ProxyCheck.io', 'IP', ' / 100');
    pushSimple('getipintel', 'GetIPIntel', 'IP', '%');

    const cs = s.crowdsec;
    if (cs?.score && cs.score.max > 0) {
      const pct = Math.round((cs.score.score / cs.score.max) * 100);
      const rangeScore = cs.metadata?.ip_range_score;
      const lbl =
        typeof rangeScore === 'number'
          ? `${cs.score.score}/${cs.score.max} (Range ${rangeScore}/5)`
          : `${cs.score.score} / ${cs.score.max}`;
      bars.push({ name: 'CrowdSec', scope: 'IP', pct, label: lbl });
    }

    if (bars.length === 0) {
      scoreBarsWrap.hidden = true;
      scoreBarsGrid.innerHTML = '';
      return;
    }

    scoreBarsWrap.hidden = false;
    scoreBarsGrid.innerHTML = bars
      .map((b) => {
        const scopeTip =
          b.scope === 'Org'
            ? isEn
              ? `${b.name} · Organization-wide abuse ratio across this netblock holder`
              : `${b.name} · 网段所属机构整体滥用比例 (Org)`
            : b.scope === 'ASN'
              ? isEn
                ? `${b.name} · Autonomous-system-wide abuse ratio across the entire ASN`
                : `${b.name} · 整个自治系统范围滥用比例 (ASN)`
              : isEn
                ? `${b.name} · Per-IP fraud / confidence score`
                : `${b.name} · 单 IP 独立欺诈/滥用评分`;
        return `
        <div class="ip-sbar-item" data-tip="${esc(scopeTip)}">
          <span class="ip-sbar-name">${esc(b.name)}</span>
          <span class="ip-sbar-scope mono">${esc(b.scope)}</span>
          <span class="ip-sbar-track" aria-hidden="true">
            <span class="ip-sbar-fill" style="width:${Math.max(b.pct, 3)}%;background:${scoreToneVar(b.pct)}"></span>
          </span>
          <span class="ip-sbar-val mono" style="color:${scoreTextInkVar(b.pct)}">${esc(b.label)}</span>
        </div>
      `;
      })
      .join('');
  }

  function formatRiskScoreCell(
    id: string,
    rec: SourceData,
  ): { html: string; isFlagged: boolean } {
    if (id === 'wikimedia') {
      const blocked = rec.metadata?.blocked === true;
      if (blocked) {
        const reason =
          typeof rec.metadata?.reason === 'string' ? rec.metadata.reason : '';
        const tipAttr = reason ? ` data-tip="${esc(reason)}"` : '';
        return {
          html: `<span class="ip-pill ip-pill-danger"${tipAttr}>${esc(isEn ? 'Global Block' : '全站段封禁')}</span>`,
          isFlagged: true,
        };
      }
      return {
        html: esc(isEn ? 'Editable (Clean)' : '未封禁'),
        isFlagged: false,
      };
    }

    if (id === 'layer3intel' && rec.score && rec.score.max > 0) {
      const pct = Math.round((rec.score.score / rec.score.max) * 100);
      const color = scoreToneVar(pct);
      const infra =
        typeof rec.metadata?.infra_type === 'string'
          ? rec.metadata.infra_type
          : '';
      const reasons = Array.isArray(rec.metadata?.risk_reasons)
        ? (rec.metadata!.risk_reasons as string[])
        : [];
      const tier =
        typeof rec.metadata?.tier === 'string' ? rec.metadata.tier : 'open';
      const tipParts = [
        infra ? `type=${infra}` : '',
        `tier=${tier}`,
        reasons.length > 0 ? `reasons=${reasons.join(', ')}` : '',
      ].filter(Boolean);
      const tipAttr =
        tipParts.length > 0 ? ` data-tip="${esc(tipParts.join(' · '))}"` : '';
      const infraSuffix =
        infra && infra !== 'residential' && infra !== 'business'
          ? ` (${infra})`
          : '';
      const isProxyInfra = [
        'isp_proxy',
        'residential_proxy',
        'datacenter_proxy',
        'corporate_proxy',
        'relay',
      ].includes(infra);
      return {
        html: `<span class="ip-score-wrap"${tipAttr}><span class="ip-score-track"><span class="ip-score-fill" style="width:${Math.max(pct, 4)}%;background:${color}"></span></span><span>${esc(`${rec.score.score} / ${rec.score.max}${infraSuffix}`)}</span></span>`,
        isFlagged: pct >= 35 || isProxyInfra,
      };
    }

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
      const color = scoreToneVar(pct);
      let label = `${rec.score.score} / ${rec.score.max}`;
      if (id === 'abuseipdb') {
        const reports = rec.metadata?.total_reports;
        label =
          typeof reports === 'number'
            ? isEn
              ? `${rec.score.score}% (${reports} reports)`
              : `${rec.score.score}%（${reports} 次举报）`
            : `${rec.score.score}%`;
      } else if (id === 'ipapi_is') {
        const asnRaw = rec.metadata?.asn_score_raw;
        if (typeof asnRaw === 'string') {
          label = `ASN ${asnRaw}`;
        }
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
      return `<span class="ip-pill ${cls}">${inlineIcons.close || ''}<span>${isEn ? 'Yes' : '是'}</span></span>`;
    }
    if (val === false) {
      return `<span class="ip-status-no">${inlineIcons.check || ''}<span>${isEn ? 'No' : '否'}</span></span>`;
    }
    return '<span class="data-missing">-</span>';
  }

  function formatRelayCell(rec: SourceData): { html: string; hit: boolean } {
    const resProviders = Array.isArray(
      rec.metadata?.residential_proxy_providers,
    )
      ? (rec.metadata!.residential_proxy_providers as string[])
      : [];
    const svc =
      (resProviders.length > 0 && resProviders.join(', ')) ||
      (typeof rec.metadata?.privacy_service === 'string' &&
        rec.metadata.privacy_service) ||
      (typeof rec.metadata?.provider === 'string' && rec.metadata.provider) ||
      '';
    const relay = rec.metadata?.relay;
    const resProxy =
      rec.metadata?.residential_proxy ?? rec.metadata?.is_residential_proxy;
    if (svc) {
      return {
        html: `<span class="ip-pill ip-pill-danger">${inlineIcons.close || ''}<span>${esc(svc)}</span></span>`,
        hit: true,
      };
    }
    if (resProxy === true) {
      const d30 = rec.metadata?.residential_proxy_days_30d;
      const lbl =
        typeof d30 === 'number'
          ? isEn
            ? `Res. Proxy (${d30}d/30d)`
            : `家宽代理 (近30天活跃${d30}天)`
          : isEn
            ? 'Res. Proxy'
            : '家宽代理';
      return {
        html: `<span class="ip-pill ip-pill-danger">${inlineIcons.close || ''}<span>${esc(lbl)}</span></span>`,
        hit: true,
      };
    }
    if (relay === true) {
      return {
        html: `<span class="ip-pill ip-pill-warn">${inlineIcons.close || ''}<span>${esc(isEn ? 'Yes' : '是')}</span></span>`,
        hit: true,
      };
    }
    if (relay === false || resProxy === false) {
      return {
        html: `<span class="ip-status-no">${inlineIcons.check || ''}<span>${isEn ? 'No' : '否'}</span></span>`,
        hit: false,
      };
    }
    return { html: '<span class="data-missing">-</span>', hit: false };
  }

  function renderRiskTable(payload: SelfPayload): void {
    renderScoreBars(payload);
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
              <td class="data-missing">-</td>
              <td class="data-missing">-</td>
            </tr>
          `,
        });
        continue;
      }

      const scoreCell = formatRiskScoreCell(id, rec);
      const relayCell = formatRelayCell(rec);
      const f = rec.flags || {};
      const rowFlagged =
        scoreCell.isFlagged ||
        relayCell.hit ||
        f.proxy === true ||
        f.vpn === true ||
        f.tor === true ||
        f.datacenter === true ||
        f.abuser === true ||
        f.robot === true;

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
            <td>${formatFlagCell(f.robot, true)}</td>
            <td>${relayCell.html}</td>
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
      riskTbody.innerHTML = `<tr><td colspan="9" class="data-missing">${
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

  function renderExposureAndDnsbl(payload: SelfPayload): void {
    const s = payload.sources || {};
    const shodan = s.shodan_internetdb;
    const gn = s.greynoise;
    const cs = s.crowdsec;
    const cidr = s.cidr_feeds;
    const ipdataLists = Array.isArray(s.ipdata?.metadata?.blocklists)
      ? (s.ipdata!.metadata!.blocklists as string[])
      : [];

    const kvRows: string[] = [];

    if (payload.family === 'ipv6') {
      shodanBadge.className = 'ip-pill ip-pill-neutral mono';
      shodanBadge.textContent = isEn
        ? 'Shodan: IPv4 Only'
        : '端口库仅收录 IPv4';
      kvRows.push(`
        <div class="ip-kv-row">
          <span class="ip-kv-key">${esc(isEn ? 'Open Ports' : '开放端口')}</span>
          <span class="ip-kv-val data-missing">${esc(isEn ? 'Shodan InternetDB indexes IPv4 only' : 'Shodan InternetDB 目前仅收录 IPv4')}</span>
        </div>
      `);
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

      kvRows.push(`
        <div class="ip-kv-row">
          <span class="ip-kv-key">${esc(isEn ? 'Open Ports' : '开放端口')}</span>
          <span class="ip-kv-val mono">${ports.length > 0 ? esc(ports.join(', ')) : esc(isEn ? 'None observed' : '未发现公网开放端口')}</span>
        </div>
        <div class="ip-kv-row">
          <span class="ip-kv-key">${esc(isEn ? 'Service Tags' : '服务标签')}</span>
          <span class="ip-kv-val mono">${tags.length > 0 ? esc(tags.join(', ')) : '-'}</span>
        </div>
        <div class="ip-kv-row">
          <span class="ip-kv-key">${esc(isEn ? 'Historical CVEs' : '历史 CVE 漏洞')}</span>
          <span class="ip-kv-val mono">${vulns.length > 0 ? esc(vulns.slice(0, 6).join(', ')) : '0'}</span>
        </div>
      `);
    } else {
      shodanBadge.className = 'ip-pill ip-pill-neutral mono';
      shodanBadge.textContent = '-';
    }

    // Wikimedia GlobalBlocks row
    const wm = s.wikimedia;
    if (wm) {
      if (wm.metadata?.blocked === true) {
        const rawRange =
          typeof wm.metadata?.target_range === 'string'
            ? wm.metadata.target_range
            : '';
        const dispRange = rawRange
          ? masked
            ? rawRange.includes('/')
              ? maskPrefix(rawRange)
              : maskIpAddress(rawRange)
            : rawRange
          : '';
        const reason =
          typeof wm.metadata?.reason === 'string' ? wm.metadata.reason : '';
        const expiry =
          typeof wm.metadata?.expiry === 'string' ? wm.metadata.expiry : '';
        const detail = [
          dispRange,
          reason,
          expiry ? (isEn ? `exp ${expiry}` : `至 ${expiry}`) : '',
        ]
          .filter(Boolean)
          .join(' · ');
        kvRows.push(`
          <div class="ip-kv-row">
            <span class="ip-kv-key">${esc(isEn ? 'Wikimedia GlobalBlock' : '维基百科全站封禁')}</span>
            <span class="ip-kv-val"><span class="ip-pill ip-pill-danger">${esc(isEn ? 'Blocked' : '命中全局封禁')}</span>${detail ? ` <span class="mono">${esc(detail)}</span>` : ''}</span>
          </div>
        `);
      } else {
        kvRows.push(`
          <div class="ip-kv-row">
            <span class="ip-kv-key">${esc(isEn ? 'Wikimedia GlobalBlock' : '维基百科全站封禁')}</span>
            <span class="ip-kv-val"><span class="ip-pill ip-pill-ok">${esc(isEn ? 'Not blocked' : '未命中全站封禁')}</span></span>
          </div>
        `);
      }
    }

    // GreyNoise summary row
    if (gn) {
      const gnCell = formatRiskScoreCell('greynoise', gn);
      const actor =
        typeof gn.metadata?.actor_name === 'string' && gn.metadata.actor_name
          ? ` <span class="mono">(${esc(gn.metadata.actor_name)})</span>`
          : '';
      kvRows.push(`
        <div class="ip-kv-row">
          <span class="ip-kv-key">GreyNoise</span>
          <span class="ip-kv-val">${gnCell.html}${actor}</span>
        </div>
      `);
    }

    // CrowdSec behaviors row
    if (cs) {
      const behaviors = Array.isArray(cs.metadata?.behaviors)
        ? (cs.metadata!.behaviors as string[])
        : [];
      const bHtml =
        behaviors.length > 0
          ? behaviors
              .map(
                (b) =>
                  `<span class="ip-pill ip-pill-danger mono">${esc(b)}</span>`,
              )
              .join('')
          : `<span class="ip-pill ip-pill-ok">${esc(isEn ? 'No attack behaviors' : '无攻击行为记录')}</span>`;
      kvRows.push(`
        <div class="ip-kv-row">
          <span class="ip-kv-key">${esc(isEn ? 'CrowdSec Behaviors' : 'CrowdSec 攻击行为')}</span>
          <span class="ip-kv-val">${bHtml}</span>
        </div>
      `);
    }

    // CIDR Blocklists + ipdata + Layer3 DROP threat feeds row
    const l3DropHit =
      s.layer3intel?.metadata?.drop_listed === true ? ['Spamhaus DROP'] : [];
    const matchedFeeds = new Set<string>([
      ...(Array.isArray(cidr?.metadata?.matched_feeds)
        ? (cidr!.metadata!.matched_feeds as string[])
        : []),
      ...ipdataLists,
      ...l3DropHit,
    ]);
    const checkedFeeds = Array.isArray(cidr?.metadata?.checked_feeds)
      ? (cidr!.metadata!.checked_feeds as string[])
      : [];
    const allFeedNames = [...new Set([...checkedFeeds, ...matchedFeeds])];
    if (allFeedNames.length > 0) {
      const feedPills = allFeedNames
        .map((fname) => {
          const isHit = matchedFeeds.has(fname);
          return `<span class="ip-pill ${isHit ? 'ip-pill-danger' : 'ip-pill-ok'} mono">${esc(fname)} · ${esc(isHit ? (isEn ? 'Listed' : '命中') : isEn ? 'Clean' : '未命中')}</span>`;
        })
        .join('');
      kvRows.push(`
        <div class="ip-kv-row">
          <span class="ip-kv-key">${esc(isEn ? 'Threat Blocklists' : '威胁黑名单明细')}</span>
          <span class="ip-kv-val">${feedPills}</span>
        </div>
      `);
    }

    shodanKv.innerHTML =
      kvRows.join('') ||
      `<div class="ip-kv-row"><span class="ip-kv-key">-</span><span class="ip-kv-val mono">-</span></div>`;

    // 25-Zone DNSBL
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
          let tipText: string;
          if (listedSet.has(zLow)) {
            badgeHtml = `<span class="ip-pill ip-pill-danger">${isEn ? 'Listed' : '命中'}</span>`;
            tipText = isEn
              ? `${zone} · Listed on this mail RBL`
              : `${zone} · 当前 IP 命中该反垃圾邮局黑名单`;
          } else if (refusedSet.has(zLow)) {
            badgeHtml = `<span class="ip-pill ip-pill-neutral">${isEn ? 'Refused' : '查询受限'}</span>`;
            tipText = isEn
              ? `${zone} · Upstream RBL refused public recursive DNS query (not a blacklist hit)`
              : `${zone} · 上游拒绝公开递归 DNS 查询（不代表命中黑名单）`;
          } else {
            badgeHtml = `<span class="ip-pill ip-pill-ok">${isEn ? 'Clean' : '未命中'}</span>`;
            tipText = isEn ? `${zone} · Not listed` : `${zone} · 未命中黑名单`;
          }
          return `<div class="ip-dnsbl-item" data-tip="${esc(tipText)}"><span class="ip-dnsbl-zone">${esc(zone)}</span>${badgeHtml}</div>`;
        })
        .join('');
    } else {
      dnsblBadge.className = 'ip-pill ip-pill-neutral mono';
      dnsblBadge.textContent = '-';
      dnsblGrid.innerHTML = '';
    }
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
      if (queryMode !== 'self') clientCheckSection.hidden = true;
      return;
    }

    if (st.status !== 'ready' || !st.data) {
      banner.hidden = true;
      contentWrap.hidden = true;
      emptyBox.hidden = false;
      clientCheckSection.hidden = true;
      if (st.status === 'rate_limited') {
        emptyTitle.textContent = isEn
          ? 'Too Many Requests'
          : '短时间内检测次数过多';
        emptyDesc.textContent = isEn
          ? `Rate limit reached. Please wait ${st.retryAfterSecs ?? 30} seconds and click Retest.`
          : `触发频率限制，请等待 ${st.retryAfterSecs ?? 30} 秒后再点「重新检测」。`;
      } else if (queryMode === 'custom') {
        emptyTitle.textContent = isEn
          ? `No ${activeStack.toUpperCase()} Record Queried`
          : `当前目标无 ${activeStack.toUpperCase()} 检测结果`;
        emptyDesc.textContent =
          st.errorMessage ||
          (isEn
            ? `Switch to the other stack tab or enter an ${activeStack.toUpperCase()} address.`
            : `你查询的目标仅包含另一协议栈地址，可切换上方标签查看。`);
      } else if (activeStack === 'v6' && states.v4.status === 'ready') {
        emptyTitle.textContent = isEn
          ? 'No IPv6 Connectivity Detected'
          : '当前网络没有连通 IPv6';
        emptyDesc.textContent = isEn
          ? 'Your network or proxy currently routes over IPv4 only. Switch to the IPv4 tab to view results.'
          : '你的本地网络或当前节点未开启 IPv6 路由，可切回 IPv4 标签查看完整结果。';
      } else {
        emptyTitle.textContent = isEn
          ? 'Unable to Reach IP Check Gateway'
          : '暂时无法连接检测节点';
        emptyDesc.textContent =
          st.errorMessage ||
          (isEn
            ? 'Check whether your browser or proxy blocks requests to ip.lowendaff.com, then click Retest.'
            : '请检查网络或广告拦截插件是否拦截了 ip.lowendaff.com，稍后点击右上角「重新检测」。');
      }
      return;
    }

    contentWrap.hidden = false;
    emptyBox.hidden = true;

    const payload = st.data;
    const degraded = payload.degraded || {};
    const budgetProtected = Object.entries(degraded)
      .filter(([, reason]) => reason === 'budget_exceeded')
      .map(([pid]) => pid);

    if (budgetProtected.length > 0) {
      banner.hidden = false;
      banner.className = 'ip-state-banner ip-banner-warn';
      bannerText.textContent = isEn
        ? `High traffic from this ASN: ${budgetProtected.length} commercial sources skipped for quota protection; offline & free RIR/DNSBL checks remain active.`
        : `当前网段短时查询较多，${budgetProtected.length} 个商业接口已启用配额保护跳过，离线库、RIR 注册与邮局黑名单不受影响。`;
    } else {
      banner.hidden = true;
    }

    const sum = deriveSummary(payload);
    heroAddr.textContent = masked ? maskIpAddress(payload.ip) : payload.ip;
    copyAddrBtn.hidden = false;

    modePill.className = `ip-pill ${queryMode === 'custom' ? 'ip-pill-blue' : 'ip-pill-neutral'}`;
    modePill.textContent =
      queryMode === 'custom'
        ? isEn
          ? customTargetLabel
            ? `Target: ${customTargetLabel}`
            : 'Target Lookup'
          : customTargetLabel
            ? `指定查询：${customTargetLabel}`
            : '指定 IP 查询'
        : isEn
          ? 'My Exit IP'
          : '本机出口';

    if (sum.topGeoCountry) {
      const place = [countryName(sum.topGeoCountry), sum.bestCity]
        .filter(Boolean)
        .join(' · ');
      countryPill.className = 'ip-pill ip-pill-neutral';
      countryPill.innerHTML = `<span class="ip-country-inline">${renderFlagHtml(sum.topGeoCountry, 13)}<span>${esc(`${place} (${sum.topGeoCountry})`)}</span></span>`;
    } else {
      countryPill.className = 'ip-pill ip-pill-neutral';
      countryPill.textContent = '-';
    }

    if (sum.verdictLabel) {
      verdictPill.hidden = false;
      verdictPill.className = `ip-pill ${sum.verdictTone}`;
      verdictPill.textContent = sum.verdictLabel;
      if (sum.verdictTip) {
        verdictPill.setAttribute('data-tip', sum.verdictTip);
      } else {
        verdictPill.removeAttribute('data-tip');
      }
    } else {
      verdictPill.hidden = true;
      verdictPill.removeAttribute('data-tip');
    }

    if (sum.asnUsage !== '-' || sum.companyUsage !== '-') {
      ispPill.hidden = false;
      const bothIsp = sum.asnUsage === 'ISP' && sum.companyUsage === 'ISP';
      const isPseudoIsp = bothIsp && sum.verdictTier === 'leased_isp';
      const anyHost =
        sum.asnUsage === 'HOSTING' || sum.companyUsage === 'HOSTING';
      ispPill.className = `ip-pill mono ${
        isPseudoIsp
          ? 'ip-pill-warn'
          : bothIsp
            ? 'ip-pill-ok'
            : anyHost
              ? 'ip-pill-warn'
              : 'ip-pill-blue'
      }`;
      ispPill.textContent = isPseudoIsp
        ? isEn
          ? `Dual-ISP (${sum.l3InfraType || 'leased'})`
          : `表象双 ISP（${sum.l3InfraType === 'isp_proxy' ? '转租静态代理' : '疑似代理池'}）`
        : bothIsp
          ? isEn
            ? 'Dual-ISP'
            : '双 ISP 家宽'
          : `ASN:${sum.asnUsage} / Org:${sum.companyUsage}`;
    } else {
      ispPill.hidden = true;
    }

    const subParts: string[] = [];
    if (sum.asn) subParts.push(`AS${sum.asn}`);
    if (sum.org) subParts.push(sum.org);
    if (sum.bgpPrefix) {
      subParts.push(masked ? maskPrefix(sum.bgpPrefix) : sum.bgpPrefix);
    }
    sublineEl.textContent = subParts.join(' · ');

    renderProfileColumns(payload, sum);
    renderClientSelfCheck(st, sum);
    renderDualIspMatrix(payload);
    renderGeoTable(payload, sum);
    renderRiskTable(payload);
    renderExposureAndDnsbl(payload);
  }

  function buildMarkdownReport(): string {
    const lines: string[] = [
      isEn
        ? '### LowEndAFF IP Quality Summary'
        : '### LowEndAFF IP 质量检测摘要',
      '',
    ];
    for (const key of ['v4', 'v6'] as const) {
      const st = states[key];
      if (st.status !== 'ready' || !st.data) continue;
      const p = st.data;
      const sum = deriveSummary(p);
      const ipStr = masked ? maskIpAddress(p.ip) : p.ip;
      const verdict = sum.verdictLabel || '-';
      lines.push(`#### ${key.toUpperCase()} · \`${ipStr}\``);
      lines.push(
        `- ASN: ${sum.asn ? `AS${sum.asn}` : '-'} (${sum.org || '-'})`,
      );
      if (sum.bgpPrefix) {
        lines.push(
          `- BGP: \`${masked ? maskPrefix(sum.bgpPrefix) : sum.bgpPrefix}\`${sum.rpkiStatus ? ` · RPKI: ${sum.rpkiStatus.toUpperCase()}` : ''}`,
        );
      }
      lines.push(`- ${isEn ? 'Verdict' : '网段定性'}: ${verdict}`);
      lines.push(
        `- ${isEn ? 'Dual-ISP' : '双 ISP 属性'}: ASN=${sum.asnUsage}, Org=${sum.companyUsage}${sum.l3InfraType ? ` (Layer3: ${sum.l3InfraType})` : ''}`,
      );
      if (typeof sum.l3Exits24 === 'number') {
        lines.push(
          `- ${isEn ? '/24 Proxy Exits' : '同 /24 活跃代理'}: ${sum.l3Exits24}`,
        );
      }
      if (sum.botPct !== undefined) {
        lines.push(
          `- ${isEn ? 'ASN Bot Ratio' : 'ASN 机器人流量'}: ${sum.botPct.toFixed(1)}%`,
        );
      }
      if (sum.scores.length > 0) {
        lines.push(
          `- ${isEn ? 'Fraud Scores' : '欺诈分范围'}: ${Math.min(...sum.scores)}–${Math.max(...sum.scores)} / 100`,
        );
      }
      lines.push('');
    }
    return lines.join('\n');
  }

  function exportJsonReport(): void {
    const reports: Record<string, unknown> = {};
    for (const key of ['v4', 'v6'] as const) {
      const st = states[key];
      if (st.status !== 'ready' || !st.data) continue;
      const clone = structuredClone(st.data);
      if (masked) {
        const origIp = clone.ip;
        clone.ip = maskIpAddress(origIp);
        for (const rec of Object.values(clone.sources || {})) {
          if (rec.hostname) rec.hostname = maskHostname(rec.hostname, origIp);
          if (rec.metadata) {
            if (typeof rec.metadata.bgp_prefix === 'string') {
              rec.metadata.bgp_prefix = maskPrefix(rec.metadata.bgp_prefix);
            }
            if (typeof rec.metadata.cidr === 'string') {
              rec.metadata.cidr = maskPrefix(rec.metadata.cidr);
            }
            if (typeof rec.metadata.target_range === 'string') {
              rec.metadata.target_range = rec.metadata.target_range.includes(
                '/',
              )
                ? maskPrefix(rec.metadata.target_range)
                : maskIpAddress(rec.metadata.target_range);
            }
            delete rec.metadata.handle;
            delete rec.metadata.parent_handle;
            delete rec.metadata.lat;
            delete rec.metadata.lon;
            delete rec.metadata.postal;
          }
        }
      }
      reports[key] = clone;
    }
    const activeData = states[activeStack].data;
    const fileIp = activeData
      ? maskIpAddress(activeData.ip).replace(/[*.:]/g, '-')
      : 'dualstack';
    const doc = {
      tool: 'lowendaff-ip-quality',
      exported_at: new Date().toISOString(),
      masked,
      source: 'https://lowendaff.com/ip/',
      reports,
    };
    triggerDownload(
      new Blob([JSON.stringify(doc, null, 2)], { type: 'application/json' }),
      `lowendaff-ip-${fileIp}-${Date.now()}.json`,
    );
  }

  /**
   * Exports a 2x DPI full-report PNG via `modern-screenshot`, cloning the live
   * report DOM in masked state synchronously (zero visual flicker) and rendering
   * at desktop width so tables never clip even on narrow mobile viewports.
   */
  async function exportAutoMaskedPng(): Promise<void> {
    const cur = states[activeStack];
    if (cur.status !== 'ready' || !cur.data || exportPngBtn.disabled) return;
    const captureArea = root!.querySelector<HTMLElement>(
      '[data-ip-capture-area]',
    );
    if (!captureArea) return;

    const payload = cur.data;
    const maskedIp = maskIpAddress(payload.ip);
    const prevLabel = exportPngLabel.textContent || '';
    exportPngBtn.disabled = true;
    exportPngLabel.textContent = isEn ? 'Rendering PNG…' : '正在生成长图…';

    let host: HTMLDivElement | null = null;
    try {
      const { domToPng } = await import('modern-screenshot');

      const wasMasked = masked;
      if (!wasMasked) {
        masked = true;
        renderActiveStack();
      }
      const clonedReport = captureArea.cloneNode(true) as HTMLElement;
      if (!wasMasked) {
        masked = false;
        renderActiveStack();
      }

      clonedReport
        .querySelectorAll(
          '[data-ip-copy-addr], .ip-filter-pills, [data-hint-content], .heading-hint-trigger > span',
        )
        .forEach((el) => el.remove());

      const cs = getComputedStyle(document.body);
      const canvasBg = cs.backgroundColor || '#f6f5f4';
      const tsUtc = `${new Date().toISOString().replace('T', ' ').slice(0, 19)} UTC`;

      host = document.createElement('div');
      host.setAttribute('aria-hidden', 'true');
      host.style.cssText =
        'position:fixed;left:-99999px;top:0;width:1240px;pointer-events:none;z-index:-1;';

      const sheet = document.createElement('div');
      sheet.className = 'ip-check-page ip-export-sheet';
      sheet.innerHTML = `
        <div class="ip-export-brandbar">
          <span class="ip-export-brand-title">${esc(
            isEn
              ? 'LowEndAFF · IP Quality Report (Auto-Masked)'
              : 'LowEndAFF · IP 质量检测报告（已自动打码）',
          )}</span>
          <span class="ip-export-brand-meta mono">${esc(tsUtc)}</span>
        </div>
      `;
      sheet.appendChild(clonedReport);

      const footer = document.createElement('div');
      footer.className = 'ip-export-footer mono';
      footer.innerHTML = `
        <span>https://lowendaff.com/ip/</span>
        <span>${esc(
          isEn
            ? 'IP octets, BGP prefix, PTR, postal code & coordinates masked automatically'
            : '已自动隐去 IP 后两段、BGP 前缀、反向解析、邮编与精确坐标',
        )}</span>
      `;
      sheet.appendChild(footer);
      host.appendChild(sheet);
      document.body.appendChild(host);

      const imgs = Array.from(sheet.querySelectorAll<HTMLImageElement>('img'));
      await Promise.all(
        imgs.map((img) => {
          img.loading = 'eager';
          return typeof img.decode === 'function'
            ? img.decode().catch(() => {})
            : Promise.resolve();
        }),
      );

      const dataUrl = await domToPng(sheet, {
        scale: 2,
        backgroundColor: canvasBg,
      });
      const blob = await (await fetch(dataUrl)).blob();
      const safeName = maskedIp.replace(/[*.:]+/g, '-').replace(/^-+|-+$/g, '');
      triggerDownload(blob, `lowendaff-ip-${safeName}-${Date.now()}.png`);

      exportPngLabel.textContent = isEn ? 'Saved PNG' : '已导出长图';
      window.setTimeout(() => {
        exportPngLabel.textContent = isEn ? 'Save Masked PNG' : '导出打码长图';
      }, 1600);
    } catch {
      exportPngLabel.textContent = prevLabel;
    } finally {
      host?.remove();
      const latest = states[activeStack];
      exportPngBtn.disabled = !(latest.status === 'ready' && latest.data);
    }
  }

  async function runSelfDualStackProbe(): Promise<void> {
    const seq = ++runSeq;
    queryMode = 'self';
    customTargetLabel = '';
    customTargets = {};
    showQueryHint('');
    states.v4 = { status: 'loading' };
    states.v6 = { status: 'loading' };
    webRtc = {
      status: 'checking',
      supported: true,
      publicIps: [],
      hasMdns: false,
    };
    renderActiveStack();

    const pRtc = probeWebRtcPublicIps().then((res) => {
      if (seq !== runSeq) return;
      webRtc = { status: 'done', ...res };
      renderActiveStack();
    });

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

    await Promise.allSettled([p4, p6, pRtc]);
  }

  async function runCustomQuery(rawInput: string): Promise<void> {
    const trimmed = rawInput.trim();
    if (!trimmed) {
      if (window.location.search.includes('q=')) {
        window.history.replaceState(null, '', window.location.pathname);
      }
      await runSelfDualStackProbe();
      return;
    }

    if (trimmed.includes('@')) {
      showQueryHint(
        isEn
          ? 'Proxy credentials are not accepted for security reasons. Enter a public IP or domain directly.'
          : '出于安全考虑不接收代理账号密码，请直接输入公网 IP 或测试域名。',
        true,
      );
      return;
    }

    let targets: { v4?: string; v6?: string } = {};
    if (isValidIpv4(trimmed)) {
      if (isNonGlobalIpv4(trimmed)) {
        showQueryHint(
          isEn
            ? 'Private, loopback, and reserved IPv4 addresses cannot be queried.'
            : '不支持查询内网、回环或保留网段 IPv4 地址。',
          true,
        );
        return;
      }
      targets = { v4: trimmed };
    } else if (isPlausibleIpv6(trimmed)) {
      if (isNonGlobalIpv6(trimmed)) {
        showQueryHint(
          isEn
            ? 'Local, link-local, and documentation IPv6 addresses cannot be queried.'
            : '不支持查询本地链路、内网或文档示例 IPv6 地址。',
          true,
        );
        return;
      }
      targets = { v6: trimmed };
    } else if (isDomainName(trimmed)) {
      showQueryHint(
        isEn
          ? `Resolving A / AAAA records for ${trimmed}…`
          : `正在解析域名 ${trimmed} 的 A / AAAA 记录…`,
      );
      targets = await resolveDomainDoh(trimmed);
      if (!targets.v4 && !targets.v6) {
        showQueryHint(
          isEn
            ? `Could not resolve a public IPv4/IPv6 record for ${trimmed}.`
            : `未能解析出域名 ${trimmed} 的公网 IPv4 / IPv6 地址。`,
          true,
        );
        return;
      }
      const resolvedParts = [targets.v4, targets.v6]
        .filter(Boolean)
        .join(' · ');
      showQueryHint(
        isEn
          ? `Resolved ${trimmed} -> ${resolvedParts}`
          : `已解析 ${trimmed} → ${resolvedParts}`,
      );
    } else {
      showQueryHint(
        isEn
          ? 'Please enter a valid public IPv4, IPv6, or domain name.'
          : '请输入合法的公网 IPv4、IPv6 地址或域名。',
        true,
      );
      return;
    }

    const seq = ++runSeq;
    queryMode = 'custom';
    customTargetLabel = trimmed;
    customTargets = targets;

    const urlObj = new URL(window.location.href);
    urlObj.searchParams.set('q', trimmed);
    window.history.replaceState(null, '', urlObj.toString());

    states.v4 = targets.v4 ? { status: 'loading' } : { status: 'unreachable' };
    states.v6 = targets.v6 ? { status: 'loading' } : { status: 'unreachable' };
    activeStack = targets.v4 ? 'v4' : 'v6';
    renderActiveStack();

    // Use whichever gateway is reachable (v4Url primary, fallback v6Url)
    const lookupWithFallback = async (ip: string): Promise<StackState> => {
      const primary = await probeEndpoint(v4Url, ip);
      if (primary.status !== 'unreachable' || v6Url === v4Url) return primary;
      return probeEndpoint(v6Url, ip);
    };

    const jobs: Array<Promise<void>> = [];
    if (targets.v4) {
      jobs.push(
        lookupWithFallback(targets.v4).then((res) => {
          if (seq !== runSeq) return;
          states.v4 = res;
          renderActiveStack();
        }),
      );
    }
    if (targets.v6) {
      jobs.push(
        lookupWithFallback(targets.v6).then((res) => {
          if (seq !== runSeq) return;
          states.v6 = res;
          renderActiveStack();
        }),
      );
    }
    await Promise.allSettled(jobs);
  }

  // Tab click + shared roving ArrowLeft/ArrowRight/Home/End keyboard navigation
  const tabButtons = Array.from(
    root.querySelectorAll<HTMLButtonElement>('[data-ip-stack-tab]'),
  );
  tabButtons.forEach((btn) => {
    btn.addEventListener('click', () => {
      activeStack = btn.dataset.ipStackTab as StackKey;
      renderActiveStack();
    });
  });
  bindRovingTabs(
    tabButtons,
    (_idx, targetBtn) => {
      activeStack = targetBtn.dataset.ipStackTab as StackKey;
      renderActiveStack();
    },
    { twoItemToggle: true },
  );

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

  queryForm.addEventListener('submit', (ev) => {
    ev.preventDefault();
    void runCustomQuery(queryInput.value);
  });

  backSelfBtn.addEventListener('click', () => {
    queryInput.value = '';
    if (window.location.search.includes('q=')) {
      window.history.replaceState(null, '', window.location.pathname);
    }
    void runSelfDualStackProbe();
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

  exportPngBtn.addEventListener('click', () => {
    void exportAutoMaskedPng();
  });

  exportJsonBtn.addEventListener('click', () => {
    exportJsonReport();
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
        copyReportLabel.textContent = isEn ? 'Copy Summary' : '复制摘要';
      }, 1400);
    } catch {}
  });

  retestBtn.addEventListener('click', () => {
    if (queryMode === 'custom' && (customTargets.v4 || customTargets.v6)) {
      void runCustomQuery(customTargetLabel || queryInput.value);
    } else {
      void runSelfDualStackProbe();
    }
  });

  const initialQ = new URLSearchParams(window.location.search).get('q');
  if (initialQ && initialQ.trim()) {
    queryInput.value = initialQ.trim();
    void runCustomQuery(initialQ.trim());
  } else {
    void runSelfDualStackProbe();
  }
}

initIpCheckPage();
