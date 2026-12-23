import { isIP } from 'node:net';
import { z } from 'astro/zod';
import type { Locale } from './i18n.ts';

export const leasedLineKinds = ['iepl', 'iplc', 'ix'] as const;
export type LeasedLineKind = (typeof leasedLineKinds)[number];

export const leasedLineAccessModes = ['direct', 'cloud-front'] as const;
export type LeasedLineAccessMode = (typeof leasedLineAccessModes)[number];

const MASKED_IPV4_RE =
  /(?<![\d.])\d{1,3}\.\d{1,3}\.(?:\d{1,3}|\\?\*)\.(?:\d{1,3}|\\?\*)(?![\d.])/g;
const CANDIDATE_IPV4_RE = /(?<![\d.])(?:\d{1,3}\.){3}\d{1,3}(?![\d.])/g;
const CANDIDATE_IPV6_RE =
  /(?<![0-9a-fA-F:])(?:[0-9a-fA-F]{0,4}:){2,7}[0-9a-fA-F]{0,4}(?![0-9a-fA-F:])/g;
const MASKED_IPV6_RE =
  /(?<![0-9a-fA-F:])(?:[0-9a-fA-F]{1,4}:){2,6}\\?\*(?![0-9a-fA-F:])/g;

export function containsIpAddressLiteral(value: string): boolean {
  for (const match of value.matchAll(CANDIDATE_IPV4_RE)) {
    if (isIP(match[0]) === 4) return true;
  }
  for (const match of value.matchAll(MASKED_IPV4_RE)) {
    if (match[0].includes('*')) return true;
  }
  for (const match of value.matchAll(CANDIDATE_IPV6_RE)) {
    if (isIP(match[0]) === 6) return true;
  }
  if (MASKED_IPV6_RE.test(value)) {
    MASKED_IPV6_RE.lastIndex = 0;
    return true;
  }
  return false;
}

const safeLeasedLineText = z
  .string()
  .trim()
  .min(1)
  .refine(
    (val) => !containsIpAddressLiteral(val),
    'Leased-line metadata must not contain IPv4 or IPv6 address literals (keep domestic ingress and jump-host IPs private)',
  );

export const leasedLineSchema = z
  .object({
    kind: z.enum(leasedLineKinds),
    access: z.enum(leasedLineAccessModes),
    entryCity: safeLeasedLineText,
    exitCity: safeLeasedLineText,
    internalRttMs: z.number().positive().max(500).optional(),
    frontProviders: z.array(safeLeasedLineText).default([]),
    accessNote: safeLeasedLineText.optional(),
    ipDelivery: safeLeasedLineText.optional(),
    kycRequired: z.boolean().optional(),
    exitOutboundOnly: z.boolean().optional(),
  })
  .superRefine((val, ctx) => {
    if (val.access === 'cloud-front' && val.frontProviders.length === 0) {
      ctx.addIssue({
        code: 'custom',
        path: ['frontProviders'],
        message:
          'leasedLine.frontProviders must list at least one supported cloud provider when access is "cloud-front"',
      });
    }
  });

export const leasedLineEnSchema = z.object({
  entryCity: safeLeasedLineText.optional(),
  exitCity: safeLeasedLineText.optional(),
  frontProviders: z.array(safeLeasedLineText).min(1).optional(),
  accessNote: safeLeasedLineText.optional(),
  ipDelivery: safeLeasedLineText.optional(),
});

export type LeasedLine = z.infer<typeof leasedLineSchema>;
export type LeasedLineEn = z.infer<typeof leasedLineEnSchema>;

const CITY_EN_MAP: Record<string, string> = {
  广州: 'Guangzhou',
  深圳: 'Shenzhen',
  东莞: 'Dongguan',
  佛山: 'Foshan',
  河源: 'Heyuan',
  中山: 'Zhongshan',
  珠海: 'Zhuhai',
  厦门: 'Xiamen',
  泉州: 'Quanzhou',
  福州: 'Fuzhou',
  上海: 'Shanghai',
  北京: 'Beijing',
  杭州: 'Hangzhou',
  苏州: 'Suzhou',
  宁波: 'Ningbo',
  南京: 'Nanjing',
  青岛: 'Qingdao',
  天津: 'Tianjin',
  成都: 'Chengdu',
  香港: 'Hong Kong',
  东京: 'Tokyo',
  大阪: 'Osaka',
  新加坡: 'Singapore',
  台北: 'Taipei',
  首尔: 'Seoul',
  曼谷: 'Bangkok',
  吉隆坡: 'Kuala Lumpur',
  洛杉矶: 'Los Angeles',
  圣何塞: 'San Jose',
  西雅图: 'Seattle',
  法兰克福: 'Frankfurt',
  伦敦: 'London',
  阿姆斯特丹: 'Amsterdam',
};

const CLOUD_PROVIDER_EN_MAP: Record<string, string> = {
  阿里云: 'Alibaba Cloud',
  腾讯云: 'Tencent Cloud',
  华为云: 'Huawei Cloud',
  火山引擎: 'Volcengine',
  UCloud: 'UCloud',
  百度智能云: 'Baidu AI Cloud',
  百度云: 'Baidu Cloud',
  京东云: 'JD Cloud',
  天翼云: 'China Telecom Cloud',
  移动云: 'China Mobile Cloud',
  联通云: 'China Unicom Cloud',
  青云: 'QingCloud',
  金山云: 'Kingsoft Cloud',
};

export function formatLeasedLineKind(kind: LeasedLineKind): string {
  return kind.toUpperCase();
}

export function localizeLeasedLineCity(
  zhCity: string,
  enOverride: string | undefined,
  locale: Locale,
): string {
  if (locale !== 'en') return zhCity;
  if (enOverride?.trim()) return enOverride.trim();
  return CITY_EN_MAP[zhCity.trim()] ?? zhCity.trim();
}

export function localizeCloudProviders(
  zhProviders: string[],
  enOverride: string[] | undefined,
  locale: Locale,
): string[] {
  if (locale !== 'en') return zhProviders;
  if (enOverride && enOverride.length > 0) return enOverride;
  return zhProviders.map((p) => CLOUD_PROVIDER_EN_MAP[p.trim()] ?? p.trim());
}

export function formatLeasedLineDirection(
  ll: LeasedLine,
  enLl: LeasedLineEn | undefined,
  locale: Locale = 'zh',
): string {
  const entry = localizeLeasedLineCity(ll.entryCity, enLl?.entryCity, locale);
  const exit = localizeLeasedLineCity(ll.exitCity, enLl?.exitCity, locale);
  return `${entry} → ${exit}`;
}

export function formatLeasedLineRouteWithKind(
  ll: LeasedLine,
  enLl: LeasedLineEn | undefined,
  locale: Locale = 'zh',
): string {
  return `${formatLeasedLineDirection(ll, enLl, locale)} · ${formatLeasedLineKind(ll.kind)}`;
}

export function formatLeasedLineAccessLabel(
  ll: LeasedLine,
  enLl: LeasedLineEn | undefined,
  locale: Locale = 'zh',
): string {
  const isEn = locale === 'en';
  const note = isEn ? (enLl?.accessNote ?? ll.accessNote) : ll.accessNote;

  if (ll.access === 'cloud-front') {
    const providers = localizeCloudProviders(
      ll.frontProviders,
      enLl?.frontProviders,
      locale,
    );
    const providerList = providers.join(' / ');
    if (isEn) {
      return note
        ? `Cloud Front-End (${providerList}) · ${note}`
        : `Cloud Front-End (${providerList})`;
    }
    return note
      ? `需云厂商前置（${providerList}）· ${note}`
      : `需云厂商前置（${providerList}）`;
  }

  if (isEn) {
    return note ? `Direct Public Ingress (${note})` : 'Direct Public Ingress';
  }
  return note ? `普通公网直连（${note}）` : '普通公网直连入口';
}

export function formatLeasedLineAccessShort(
  ll: LeasedLine,
  enLl: LeasedLineEn | undefined,
  locale: Locale = 'zh',
): string {
  const isEn = locale === 'en';
  if (ll.access === 'cloud-front') {
    const providers = localizeCloudProviders(
      ll.frontProviders,
      enLl?.frontProviders,
      locale,
    );
    const shortList =
      providers.length > 3
        ? `${providers.slice(0, 3).join('/')} +${providers.length - 3}`
        : providers.join('/');
    return isEn ? `Cloud-Front (${shortList})` : `需云厂前置（${shortList}）`;
  }
  const note = isEn ? enLl?.accessNote : ll.accessNote;
  if (note) {
    return isEn ? `Direct (${note})` : `公网直连（${note}）`;
  }
  return isEn ? 'Direct Public Ingress' : '公网直连入口';
}

export function formatLeasedLineCompactSummary(
  ll: LeasedLine,
  enLl: LeasedLineEn | undefined,
  locale: Locale = 'zh',
): string {
  const isEn = locale === 'en';
  const entry = localizeLeasedLineCity(ll.entryCity, enLl?.entryCity, locale);
  const exit = localizeLeasedLineCity(ll.exitCity, enLl?.exitCity, locale);
  const kind = formatLeasedLineKind(ll.kind);
  const mode =
    ll.access === 'cloud-front'
      ? isEn
        ? 'Cloud-Front'
        : '需云厂前置'
      : isEn
        ? 'Direct'
        : '直连';
  const rtt =
    ll.internalRttMs !== undefined
      ? isEn
        ? ` (${ll.internalRttMs} ms)`
        : `（端内 ${ll.internalRttMs} ms）`
      : '';
  return `${entry}→${exit} ${kind} · ${mode}${rtt}`;
}

export function formatLeasedLineRestrictionsShort(
  ll: LeasedLine,
  enLl: LeasedLineEn | undefined,
  locale: Locale = 'zh',
): string {
  const isEn = locale === 'en';
  const parts: string[] = [];
  const ipDeliv = isEn ? (enLl?.ipDelivery ?? ll.ipDelivery) : ll.ipDelivery;
  if (ipDeliv) parts.push(ipDeliv);
  if (ll.exitOutboundOnly) {
    parts.push(isEn ? 'Exit outbound-only' : '海外出口只出不进');
  }
  if (ll.kycRequired) {
    parts.push(isEn ? 'KYC required' : '需实名');
  }
  return parts.join(' · ');
}

export function buildLeasedLineSpecTableRows(
  ll: LeasedLine,
  enLl: LeasedLineEn | undefined,
  locale: Locale = 'zh',
): [string, string][] {
  const isEn = locale === 'en';
  const rows: [string, string][] = [
    [
      isEn ? 'Route & Line Type' : '专线类别与方向',
      formatLeasedLineRouteWithKind(ll, enLl, locale),
    ],
    [
      isEn ? 'Ingress & Front-End' : '接入方式与前置要求',
      formatLeasedLineAccessLabel(ll, enLl, locale),
    ],
  ];

  if (ll.internalRttMs !== undefined) {
    rows.push([
      isEn ? 'Measured Internal RTT' : '实测端内延迟',
      `${ll.internalRttMs} ms`,
    ]);
  }

  const ipParts: string[] = [];
  const ipDeliv = isEn ? (enLl?.ipDelivery ?? ll.ipDelivery) : ll.ipDelivery;
  if (ipDeliv) ipParts.push(ipDeliv);
  if (ll.exitOutboundOnly === true) {
    ipParts.push(
      isEn
        ? 'Overseas exit IP is outbound-only (no direct inbound hosting)'
        : '海外出口只出不进（不可直接反向建站）',
    );
  } else if (ll.exitOutboundOnly === false) {
    ipParts.push(
      isEn
        ? 'Overseas exit IP accepts inbound connections'
        : '海外出口支持入站连接',
    );
  }
  if (ipParts.length > 0) {
    rows.push([
      isEn ? 'IP Delivery & Direction' : 'IP 交付与连接方向',
      ipParts.join('；'),
    ]);
  }

  if (ll.kycRequired !== undefined) {
    rows.push([
      isEn ? 'KYC Requirement' : '实名认证',
      ll.kycRequired
        ? isEn
          ? 'Real-name KYC required'
          : '需实名认证'
        : isEn
          ? 'No KYC required'
          : '免实名',
    ]);
  }

  return rows;
}
