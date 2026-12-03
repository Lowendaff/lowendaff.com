import type { CollectionEntry } from 'astro:content';
import { localePath, vendorDisplayName, type Locale } from './i18n.ts';
import { countryLabel, getRecords, postPath } from './records.ts';
import {
  getReviewTypeLabel,
  reviewTypes,
  type ReviewType,
} from './review-types.ts';

export const MIN_TYPE_HUB_POSTS = 1;
export const MIN_COUNTRY_HUB_POSTS = 2;
export const MIN_VENDOR_HUB_POSTS = 2;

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
      const locations = [
        ...new Set(
          matched
            .map(({ data }) =>
              isEn ? (data.en?.location ?? data.location) : data.location,
            )
            .filter(Boolean),
        ),
      ];
      return {
        kind: 'vendor',
        key: vendor,
        slug,
        path: localePath(`/vendors/${slug}/`, locale),
        title: isEn ? `${displayVendor} Benchmarks` : `${vendor} 测评汇总`,
        seoTitle: isEn
          ? `${displayVendor} VPS & Server Benchmark Reviews (CPU / Unlock / Routes) · LowEndAFF`
          : `${vendor} VPS 与服务器实测记录汇总（跑分 / 解锁 / 回程） · LowEndAFF`,
        heading: isEn
          ? `${displayVendor} Benchmark Archive`
          : `${vendor} 实测档案汇总`,
        description: isEn
          ? `Explore ${matched.length} independent server benchmarks for ${displayVendor} (${locations.join(', ')}), comparing hardware performance, IP reputation, streaming unlock, and return routes.`
          : `汇总 ${matched.length} 篇 ${vendor} 旗下机房（${locations.join('、')}）的服务器实测记录，提供性能基准、IP 质量、流媒体解锁与三网回程客观数据对比。`,
        lead: isEn
          ? `${matched.length} benchmark reviews across ${displayVendor} locations and plans.`
          : `共收录 ${matched.length} 篇 ${vendor} 不同地区与机型的实测记录。`,
        lastmod: latestDate(matched),
        posts: matched,
        records: getRecords(matched, locale),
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
