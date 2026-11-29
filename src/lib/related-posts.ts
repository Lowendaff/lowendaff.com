import type { CollectionEntry } from 'astro:content';
import { localePath, vendorDisplayName, type Locale } from './i18n.ts';
import { postPath } from './posts.ts';
import { countryLabel } from './records.ts';
import { reviewPlaceHref } from './review-map.ts';
import { getReviewTypeLabel } from './review-types.ts';
import { buildTopicHubs } from './topic-hubs.ts';

const MACRO_REGIONS_ZH: Record<string, string> = {
  US: '北美西岸与美东',
  CA: '北美西岸与美东',
  MX: '北美与拉美',
  HK: '亚太东亚枢纽',
  MO: '亚太东亚枢纽',
  TW: '亚太东亚枢纽',
  JP: '亚太东亚枢纽',
  KR: '亚太东亚枢纽',
  SG: '东南亚与澳新',
  MY: '东南亚与澳新',
  TH: '东南亚与澳新',
  VN: '东南亚与澳新',
  ID: '东南亚与澳新',
  AU: '东南亚与澳新',
  DE: '欧洲骨干枢纽',
  NL: '欧洲骨干枢纽',
  GB: '欧洲骨干枢纽',
  UK: '欧洲骨干枢纽',
  FR: '欧洲骨干枢纽',
};

const MACRO_REGIONS_EN: Record<string, string> = {
  US: 'North America',
  CA: 'North America',
  MX: 'North & Latin America',
  HK: 'East Asia Hub',
  MO: 'East Asia Hub',
  TW: 'East Asia Hub',
  JP: 'East Asia Hub',
  KR: 'East Asia Hub',
  SG: 'SE Asia & Oceania',
  MY: 'SE Asia & Oceania',
  TH: 'SE Asia & Oceania',
  VN: 'SE Asia & Oceania',
  ID: 'SE Asia & Oceania',
  AU: 'SE Asia & Oceania',
  DE: 'European Backbone',
  NL: 'European Backbone',
  GB: 'European Backbone',
  UK: 'European Backbone',
  FR: 'European Backbone',
};

export interface RelatedArticleItem {
  id: string;
  href: string;
  external: boolean;
  title: string;
  description: string;
  merchant: string;
  country: string;
  location: string;
  reviewTypeLabel: string;
  date: string;
  reasons: string[];
  score: number;
}

export interface InferredTopicChannel {
  badge: string;
  title: string;
  subtitle: string;
  href: string;
  icon: string;
  countryCode?: string;
}

export function buildRecommendations(
  current: CollectionEntry<'posts'>,
  allPosts: CollectionEntry<'posts'>[],
  limit = 6,
  locale: Locale = 'zh',
) {
  const isEn = locale === 'en';
  const macroMap = isEn ? MACRO_REGIONS_EN : MACRO_REGIONS_ZH;
  const p = current.data;
  const currentHref = postPath(current, locale);
  const currentId = p.recordId || current.id;
  const currentTags = new Set(
    (isEn
      ? (p.en?.tags ?? p.tags)
      : [...(p.tags || []), ...(p.categories || [])]
    )
      .map((t) => t.trim())
      .filter(Boolean),
  );
  const currentMacro = p.country ? macroMap[p.country] : undefined;

  const articles: RelatedArticleItem[] = allPosts
    .filter(({ data }) => !data.draft)
    .filter((entry) => {
      const id = entry.data.recordId || entry.id;
      const href =
        entry.data.kind === 'archive-reference'
          ? entry.data.archiveSnapshot!
          : postPath(entry, locale);
      return id !== currentId && href !== currentHref;
    })
    .map((entry) => {
      const d = entry.data;
      let score = 0;
      const reasons: string[] = [];
      const entryMerchant = vendorDisplayName(d.vendor, locale);
      const entryCity = isEn ? (d.en?.city ?? d.geo.city) : d.geo.city;

      if (d.vendor === p.vendor) {
        score += 6;
        reasons.push(
          isEn
            ? `Same Provider · ${entryMerchant}`
            : `同商家 · ${entryMerchant}`,
        );
      }

      if (p.country && d.country === p.country) {
        if (p.geo?.city && d.geo?.city === p.geo.city) {
          score += 5;
          reasons.push(
            isEn ? `Same City · ${entryCity}` : `同城市 · ${entryCity}`,
          );
        } else {
          score += 4;
          reasons.push(
            isEn
              ? `Same Region · ${countryLabel(d.country, locale)}`
              : `同地区 · ${countryLabel(d.country, locale)}`,
          );
        }
      } else if (
        currentMacro &&
        d.country &&
        macroMap[d.country] === currentMacro
      ) {
        score += 2;
        reasons.push(
          isEn
            ? `Nearby Region · ${currentMacro}`
            : `相邻区域 · ${currentMacro}`,
        );
      }

      const candidateTags = (
        isEn
          ? (d.en?.tags ?? d.tags)
          : [...(d.tags || []), ...(d.categories || [])]
      )
        .map((t) => t.trim())
        .filter(Boolean);
      const sharedTags = candidateTags.filter((t) => currentTags.has(t));
      if (sharedTags.length > 0) {
        score += Math.min(6, sharedTags.length * 3);
        reasons.push(
          isEn ? `Shared Tag · ${sharedTags[0]}` : `同标签 · ${sharedTags[0]}`,
        );
      }

      const typeLabel = getReviewTypeLabel(d.reviewType, locale);
      if (d.reviewType === p.reviewType) {
        score += 1;
        if (reasons.length === 0) {
          reasons.push(
            isEn ? `Same Type · ${typeLabel}` : `同类机型 · ${typeLabel}`,
          );
        }
      }

      if (reasons.length === 0) {
        reasons.push(isEn ? 'Related Benchmark' : '其他实测推荐');
      }

      const displayTitle = isEn ? (d.en?.title ?? d.title) : d.title;
      return {
        id: d.recordId || entry.id,
        href:
          d.kind === 'archive-reference'
            ? d.archiveSnapshot!
            : postPath(entry, locale),
        external: d.kind === 'archive-reference',
        title: displayTitle.replace(/^(?:\p{Regional_Indicator}{2}\s*)+/u, ''),
        description: isEn
          ? (d.en?.description ?? d.description ?? '')
          : d.description || '',
        merchant: entryMerchant,
        country: d.country,
        location: isEn ? (d.en?.location ?? d.location) : d.location,
        reviewTypeLabel: typeLabel,
        date: d.publishedAt,
        reasons: reasons.slice(0, 2),
        score,
      };
    })
    .sort((a, b) => b.score - a.score || b.date.localeCompare(a.date))
    .slice(0, limit);

  const hubs = buildTopicHubs(allPosts, locale);
  const inferredTopics: InferredTopicChannel[] = [];
  const currentCity = isEn ? (p.en?.city ?? p.geo?.city) : p.geo?.city;
  const currentVendor = vendorDisplayName(p.vendor, locale);
  const displayTags = isEn ? (p.en?.tags ?? p.tags) : p.tags;

  if (p.country) {
    const regionText = countryLabel(p.country, locale);
    inferredTopics.push({
      badge: isEn
        ? `Same Country / Region · ${p.country}`
        : `同国家地区 · ${p.country}`,
      title: isEn
        ? `${regionText}${currentCity ? ` · ${currentCity}` : ''} Benchmarks`
        : `${regionText}${currentCity ? ` · ${currentCity}` : ''} 相关测评`,
      subtitle: isEn
        ? `Explore other VPS and dedicated server benchmarks in ${regionText}`
        : `检索位于${regionText}机房的其他 VPS 与独服实测数据`,
      href: hubs.countryHubHref(p.country),
      icon: 'location-line',
      countryCode: p.country,
    });
  }
  if (currentCity && p.country) {
    inferredTopics.push({
      badge: isEn ? '3D Globe Locator' : '空间邻近节点',
      title: isEn
        ? `Locate ${currentCity} on the 3D Globe`
        : `在 3D 地图定位 ${currentCity}`,
      subtitle: isEn
        ? 'Browse benchmarks in this city and neighboring datacenters'
        : '查看当地及周边城市的测评记录',
      href: reviewPlaceHref(p.country, currentCity, p.reviewType, locale),
      icon: 'earth-2-line',
    });
  }
  inferredTopics.push({
    badge: isEn
      ? `Provider Profile · ${currentVendor}`
      : `服务商档案 · ${currentVendor}`,
    title: isEn
      ? `${currentVendor} Plans & Sibling Benchmarks`
      : `${currentVendor} 关联机型与同级对比`,
    subtitle:
      displayTags.length > 0
        ? isEn
          ? `Tags: ${displayTags.slice(0, 3).join(' / ')}`
          : `关联标签：${displayTags.slice(0, 3).join(' / ')}`
        : isEn
          ? 'View all published benchmarks from this provider'
          : '查看这家服务商的其他测评',
    href: hubs.vendorHubHref(p.vendor),
    icon: 'building-2-line',
  });
  inferredTopics.push({
    badge: isEn ? 'Edge & Subsea Atlas' : '边缘网络延伸',
    title: isEn
      ? 'Exotic Atlas · Offbeat ASNs & Subsea Cables'
      : '奇葩小国 · 冷门地区与稀有海缆图鉴',
    subtitle: isEn
      ? 'Compare mainstream hubs against 44 rare territories and submarine cable routes'
      : '对比常规热门机房与全球 44 处奇葩小国节点的路由差异',
    href: localePath('/exotic/', locale),
    icon: 'planet-line',
  });

  return { articles, inferredTopics };
}
