import type { CollectionEntry } from 'astro:content';
import { localePath, vendorDisplayName, type Locale } from './i18n.ts';
import { countryLabel, getRecords, postPath } from './records.ts';
import {
  getReviewTypeLabel,
  reviewTypes,
  type ReviewType,
} from './review-types.ts';
import {
  buildVendorHubSummary,
  type VendorHubSummary,
} from './vendor-hub-summary.ts';

export const MIN_TYPE_HUB_POSTS = 1;
export const MIN_COUNTRY_HUB_POSTS = 2;
export const MIN_VENDOR_HUB_POSTS = 1;

export interface TopicHub {
  kind: 'type' | 'country' | 'vendor';
  key: string;
  slug: string;
  path: string;
  title: string;
  seoTitle: string;
  heading: string;
  description: string;
  lead: string;
  countryCode?: string;
  reviewType?: ReviewType;
  lastmod: string;
  posts: CollectionEntry<'posts'>[];
  records: ReturnType<typeof getRecords>;
  vendorSummary?: VendorHubSummary;
}

const VENDOR_SLUG_OVERRIDES: Record<string, string> = {
  物语云: 'wuyuidc',
  弘速云: 'hosuyun',
  筋斗云: 'nimbus',
  筋斗雲: 'nimbus',
};

export function vendorHubSlug(vendor: string): string {
  const trimmed = vendor.trim();
  if (VENDOR_SLUG_OVERRIDES[trimmed]) return VENDOR_SLUG_OVERRIDES[trimmed];
  return trimmed
    .toLowerCase()
    .replace(/[^a-z0-9\p{Script=Han}]+/gu, '-')
    .replace(/^-+|-+$/g, '');
}

function joinZhTokens(left: string, right: string): string {
  if (!left) return right;
  if (!right) return left;
  const leftAscii = /[A-Za-z0-9]$/.test(left);
  const rightAscii = /^[A-Za-z0-9$]/.test(right);
  return leftAscii || rightAscii ? `${left} ${right}` : `${left}${right}`;
}

function formatCityList(items: string[], locale: Locale): string {
  if (items.length <= 1) return items[0] ?? '';
  if (locale === 'en') {
    return `${items.slice(0, -1).join(', ')} & ${items.at(-1)}`;
  }
  return `${items.slice(0, -1).join('、')}与${items.at(-1)}`;
}

function latestDate(posts: CollectionEntry<'posts'>[]): string {
  return (
    posts
      .map(({ data }) => data.updatedAt ?? data.publishedAt)
      .sort()
      .at(-1) ?? ''
  );
}

export function buildTopicHubs(
  publishedReviewPosts: CollectionEntry<'posts'>[],
  locale: Locale = 'zh',
) {
  const isEn = locale === 'en';
  const localPosts = publishedReviewPosts.filter(
    ({ data }) => !data.draft && data.kind === 'review',
  );

  const typeHubs: TopicHub[] = [];
  for (const type of reviewTypes) {
    const matched = localPosts.filter(({ data }) => data.reviewType === type);
    if (matched.length < MIN_TYPE_HUB_POSTS) continue;
    const label = getReviewTypeLabel(type, locale);
    const countries = new Set(
      matched.map(({ data }) => data.country).filter(Boolean),
    );
    const vendors = new Set(matched.map(({ data }) => data.vendor));
    const description = isEn
      ? type === 'vps'
        ? `Browse ${matched.length} published VPS & cloud server benchmarks across ${countries.size} countries/regions and ${vendors.size} providers, featuring Geekbench, fio IOPS, %st/%si steal telemetry, streaming unlock, and China return routes.`
        : `Browse ${matched.length} bare-metal dedicated server benchmarks across ${countries.size} countries/regions and ${vendors.size} providers, featuring SMBIOS/SMART hardware verification, storage IOPS, streaming unlock, and China return routes.`
      : type === 'vps'
        ? `汇总 LowEndAFF 已发布的 ${matched.length} 篇全球 VPS 云主机实测档案，覆盖 ${countries.size} 个国家或地区与 ${vendors.size} 家服务商的 CPU 基准、%st/%si 抢占曲线、原生流媒体解锁与全国三网回程路由。`
        : `汇总 LowEndAFF 已发布的 ${matched.length} 篇独立服务器与物理裸机实测档案，覆盖 ${countries.size} 个国家或地区与 ${vendors.size} 家服务商的 SMBIOS/SMART 硬件验机、存储吞吐、原生解锁与全国三网回程路由。`;

    typeHubs.push({
      kind: 'type',
      key: type,
      slug: type,
      path: localePath(`/${type}/`, locale),
      title: isEn ? `${label} Benchmarks` : `${label} 测评记录`,
      seoTitle: isEn
        ? `${label} Benchmarks, BGP & Return Route Reviews · LowEndAFF`
        : `${label} 测评与三网回程性能实测记录 · LowEndAFF`,
      heading: isEn ? `${label} Benchmark Archive` : `${label} 实测档案库`,
      description,
      lead: isEn
        ? type === 'vps'
          ? 'Independent KVM and cloud server test records covering CPU suites, host steal (%st) telemetry, fio storage IOPS, streaming unlock, and Mainland China return routing.'
          : 'Independent bare-metal server verifications covering SMBIOS memory slots, SMART drive health, bandwidth throughput, streaming unlock, and Mainland China return routing.'
        : type === 'vps'
          ? '按真实交付机型记录 KVM / 容器云主机的处理器跑分、宿主机争抢曲线、磁盘 IOPS、原生解锁与全国三网回程。'
          : '按真实上架物理裸机记录硬件规格核验、SMART 磁盘健康、带宽吞吐、原生解锁与全国三网回程。',
      reviewType: type,
      lastmod: latestDate(matched),
      posts: matched,
      records: getRecords(matched, locale),
    });
  }

  const byCountry = new Map<string, CollectionEntry<'posts'>[]>();
  for (const post of localPosts) {
    const code = post.data.country?.trim().toUpperCase();
    if (!code) continue;
    const list = byCountry.get(code) ?? [];
    list.push(post);
    byCountry.set(code, list);
  }

  const countryHubs: TopicHub[] = [...byCountry.entries()]
    .filter(([, list]) => list.length >= MIN_COUNTRY_HUB_POSTS)
    .sort((a, b) => b[1].length - a[1].length || a[0].localeCompare(b[0]))
    .map(([code, matched]) => {
      const regionName = countryLabel(code, locale);
      const slug = code.toLowerCase();
      const cities = [
        ...new Set(
          matched
            .map(({ data }) =>
              isEn ? (data.en?.city ?? data.geo.city) : data.geo.city,
            )
            .filter(Boolean),
        ),
      ];
      const vendors = [
        ...new Set(
          matched.map(({ data }) => vendorDisplayName(data.vendor, locale)),
        ),
      ];
      return {
        kind: 'country',
        key: code,
        slug,
        path: localePath(`/countries/${slug}/`, locale),
        title: isEn
          ? `${regionName} VPS & Server Benchmarks`
          : `${regionName} VPS 与服务器测评`,
        seoTitle: isEn
          ? `${regionName} VPS & Dedicated Server Benchmarks (BGP / Unlock / Routes) · LowEndAFF`
          : `${regionName} VPS 与独立服务器实测汇总（三网回程 / 流媒体解锁） · LowEndAFF`,
        heading: isEn
          ? `${regionName} Server Benchmarks`
          : `${regionName} 服务器实测专题`,
        description: isEn
          ? `Compare ${matched.length} independent VPS and dedicated server benchmarks in ${regionName} (${cities.join(', ')}) across ${vendors.slice(0, 4).join(', ')}, covering CPU, IP reputation, streaming unlock, and return routes.`
          : `收录 ${matched.length} 篇位于${regionName}（${cities.join('、')}）的 VPS 与独立服务器实测记录，涵盖 ${vendors.slice(0, 4).join('、')} 等商家的硬件基准、IP 质量与全国三网回程路由对比。`,
        lead: isEn
          ? `${matched.length} benchmark records across ${cities.join(' / ')}.`
          : `共 ${matched.length} 篇实测档案 · 覆盖 ${cities.join(' / ')} 机房节点。`,
        countryCode: code,
        lastmod: latestDate(matched),
        posts: matched,
        records: getRecords(matched, locale),
      };
    });

  const byVendor = new Map<
    string,
    { vendor: string; posts: CollectionEntry<'posts'>[] }
  >();
  for (const post of localPosts) {
    const slug = vendorHubSlug(post.data.vendor);
    if (!slug) continue;
    const existing = byVendor.get(slug);
    if (existing) existing.posts.push(post);
    else byVendor.set(slug, { vendor: post.data.vendor, posts: [post] });
  }

  const vendorHubs: TopicHub[] = [...byVendor.entries()]
    .filter(([, entry]) => entry.posts.length >= MIN_VENDOR_HUB_POSTS)
    .sort(
      (a, b) =>
        b[1].posts.length - a[1].posts.length || a[0].localeCompare(b[0]),
    )
    .map(([slug, { vendor, posts: matched }]) => {
      const displayVendor = vendorDisplayName(vendor, locale);
      const vendorSummary = buildVendorHubSummary(vendor, matched, locale);
      const cities = [
        ...new Set(vendorSummary.rows.map((r) => r.city).filter(Boolean)),
      ];
      const locations = [
        ...new Set(vendorSummary.rows.map((r) => r.location).filter(Boolean)),
      ];
      const cityList = formatCityList(
        cities.length ? cities : locations,
        locale,
      );
      const shortTypeEn = vendorSummary.hasMixedReviewTypes
        ? 'Server'
        : matched[0]?.data.reviewType === 'dedicated'
          ? 'Dedicated Server'
          : 'VPS';
      const shortTypeZh = vendorSummary.hasMixedReviewTypes
        ? '服务器'
        : vendorSummary.primaryTypeLabel;
      const asnTagEn = vendorSummary.primaryAsnShort
        ? ` (${vendorSummary.primaryAsnShort})`
        : '';
      const asnTagZh = vendorSummary.primaryAsnShort
        ? `（${vendorSummary.primaryAsnShort}）`
        : '';
      const priceTitleEn = vendorSummary.lowestPriceShort
        ? ` (From ${vendorSummary.lowestPriceShort})`
        : '';
      const priceDescEn = vendorSummary.lowestPriceShort
        ? ` from ${vendorSummary.lowestPriceShort}`
        : '';
      const couponEn = vendorSummary.buying.coupon
        ? ` & code ${vendorSummary.buying.coupon}`
        : '';
      const priceAndCouponZh = [
        vendorSummary.lowestPriceShort
          ? `${vendorSummary.lowestPriceShort}起`
          : '',
        vendorSummary.buying.coupon
          ? `优惠码 ${vendorSummary.buying.coupon}`
          : '',
      ]
        .filter(Boolean)
        .join('，');
      const priceTitleZh = vendorSummary.lowestPriceShort
        ? `（${vendorSummary.lowestPriceShort}起）`
        : '';
      const routePhraseEn = vendorSummary.hasChinaPremiumRoutes
        ? 'CN2/9929/CMIN2 routes'
        : 'BGP & China routes';
      const routePhraseZh = vendorSummary.hasChinaPremiumRoutes
        ? 'CN2/9929/CMIN2 三网回程路由'
        : '三网回程路由';

      const vendorWithTypeZh = joinZhTokens(vendor, shortTypeZh);
      const cityWithTypeZh = cityList
        ? joinZhTokens(cityList, shortTypeZh)
        : shortTypeZh;
      const isMulti = matched.length > 1;

      const heading = isEn
        ? isMulti
          ? cities.length > 1
            ? `${displayVendor} ${shortTypeEn} Review & City Benchmarks`
            : `${displayVendor} ${shortTypeEn} Review & Benchmarks`
          : `${displayVendor} ${shortTypeEn} Provider Guide & Benchmark`
        : isMulti
          ? `${joinZhTokens(vendorWithTypeZh, '实测对比与购买指南')}`
          : `${joinZhTokens(vendorWithTypeZh, '商家档案与购买指南')}`;

      const seoTitle = isEn
        ? isMulti
          ? `${displayVendor} ${shortTypeEn} Review & Benchmarks${cityList ? `: ${cityList}` : ''}${priceTitleEn} · LowEndAFF`
          : `${displayVendor} ${shortTypeEn} Provider Guide${cityList ? `: ${cityList}` : ''}${priceTitleEn} · LowEndAFF`
        : isMulti
          ? `${joinZhTokens(vendor, '怎么样？')}${joinZhTokens(cityWithTypeZh, '实测对比')}${priceTitleZh} · LowEndAFF`
          : `${joinZhTokens(vendor, '怎么样？')}${joinZhTokens(cityWithTypeZh, '购买指南与实测')}${priceTitleZh} · LowEndAFF`;

      const description = isEn
        ? isMulti
          ? `${displayVendor} ${shortTypeEn} benchmarks${asnTagEn}${cityList ? ` in ${cityList}` : ''}${priceDescEn}: CPU & 4K IOPS, ${routePhraseEn}, streaming unlocks${couponEn}.`
          : `${displayVendor} ${shortTypeEn} guide${asnTagEn}${cityList ? ` in ${cityList}` : ''}${priceDescEn}: payment/KYC terms, 4K IOPS, ${routePhraseEn}, streaming unlocks${couponEn}.`
        : isMulti
          ? `汇总 ${matched.length} 篇 ${vendor}${asnTagZh}${joinZhTokens(cityWithTypeZh, '实测')}${priceAndCouponZh ? `（${priceAndCouponZh}）` : ''}，横向对比处理器跑分、4K 磁盘 IOPS、${routePhraseZh}与流媒体直连解锁。`
          : `整理 ${vendor}${asnTagZh}${joinZhTokens(cityWithTypeZh, '实测与购买指南')}${priceAndCouponZh ? `（${priceAndCouponZh}）` : ''}，汇总付款与验证条款、4K 磁盘 IOPS、${routePhraseZh}及流媒体解锁。`;

      const lead = isEn
        ? isMulti
          ? `Side-by-side comparison of ${matched.length} independent ${displayVendor} benchmarks${cityList ? ` across ${cityList}` : ''}, covering entry pricing, CPU & fio 4K IOPS, Mainland China three-carrier return routes, and native streaming unlocks.`
          : `Verified buying summary and hardware/network benchmark snapshot for ${displayVendor}${cityList ? ` (${cityList})` : ''}, covering origin ASN, payment & KYC terms, CPU & fio 4K IOPS, Mainland China return routes, and native streaming unlocks.`
        : isMulti
          ? `横向对比 ${matched.length} 篇 ${vendor}${cityList ? `（${cityList}）` : ''}实测记录，汇总起步价格、处理器与 4K 磁盘 IOPS、中国大陆三网回程走向、流媒体解锁与购买条款。`
          : `汇总 ${vendor}${cityList ? `（${cityList}）` : ''}实测速览与购买要点，涵盖自治域与付款验证规则、处理器与 4K 磁盘 IOPS、中国大陆三网回程及流媒体直连解锁。`;

      return {
        kind: 'vendor',
        key: vendor,
        slug,
        path: localePath(`/vendors/${slug}/`, locale),
        title: isEn ? `${displayVendor} Review` : `${vendor} 测评汇总`,
        seoTitle,
        heading,
        description,
        lead,
        lastmod: latestDate(matched),
        posts: matched,
        records: getRecords(matched, locale),
        vendorSummary,
      };
    });

  const allHubs = [...typeHubs, ...countryHubs, ...vendorHubs];
  const typePaths = new Map(typeHubs.map((h) => [h.key, h.path]));
  const countryPaths = new Map(countryHubs.map((h) => [h.key, h.path]));
  const vendorPaths = new Map(
    vendorHubs.map((h) => [vendorHubSlug(h.key), h.path]),
  );

  const tagsBase = localePath('/tags/', locale);
  const homeBase = localePath('/', locale);

  return {
    typeHubs,
    countryHubs,
    vendorHubs,
    allHubs,
    typeHubHref(type: ReviewType): string {
      return typePaths.get(type) ?? `${homeBase}?type=${type}#reviews`;
    },
    countryHubHref(code?: string): string {
      const normalized = code?.trim().toUpperCase() ?? '';
      if (!normalized) return tagsBase;
      return (
        countryPaths.get(normalized) ??
        `${tagsBase}?country=${encodeURIComponent(normalized)}`
      );
    },
    vendorHubHref(vendor: string): string {
      const slug = vendorHubSlug(vendor);
      const displayMerchant = vendorDisplayName(vendor, locale);
      return (
        (slug ? vendorPaths.get(slug) : undefined) ??
        `${tagsBase}?merchant=${encodeURIComponent(displayMerchant)}`
      );
    },
    hubListItems(hub: TopicHub) {
      return hub.posts.map((post) => ({
        name: isEn ? (post.data.en?.title ?? post.data.title) : post.data.title,
        path: postPath(post, locale),
      }));
    },
  };
}
