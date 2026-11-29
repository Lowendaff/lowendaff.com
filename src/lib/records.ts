import type { CollectionEntry } from 'astro:content';
import { regionDisplayName, vendorDisplayName, type Locale } from './i18n.ts';
import { rankPostsWithVendorPinCap } from './post-sort.ts';
import { getReviewTypeLabel } from './review-types.ts';
import { normalizeEnglishReviewTitle } from './review-url.ts';

const localPostPath = (permalink: string) => encodeURI(permalink);

export function postEnglishPermalink(
  post: Pick<CollectionEntry<'posts'>, 'data'> & { id?: string },
): string {
  if (post.data.en?.permalink) return post.data.en.permalink;
  const dateSource =
    (post.data.testedAt && /^\d{4}-\d{2}-\d{2}/.test(post.data.testedAt)
      ? post.data.testedAt
      : post.data.publishedAt) ?? '2026-01-01';
  const rawDate = dateSource.slice(0, 10).replaceAll('-', '');
  const slug =
    normalizeEnglishReviewTitle(post.id ?? '') ||
    normalizeEnglishReviewTitle(post.data.title) ||
    'review';
  return `/en/reviews/${slug}-${rawDate}/`;
}

export const postPath = (
  post: Pick<CollectionEntry<'posts'>, 'data'> & { id?: string },
  locale: Locale = 'zh',
) =>
  locale === 'en'
    ? localPostPath(postEnglishPermalink(post))
    : localPostPath(post.data.permalink!);

export const countryEmoji = (code: string) =>
  code === 'TW'
    ? '🌏'
    : code && code !== 'unspecified'
      ? String.fromCodePoint(...[...code].map((c) => c.charCodeAt(0) + 127397))
      : '🌐';

export const countryLabel = (code: string, locale: Locale = 'zh') =>
  regionDisplayName(code, locale);

export function recordTags(
  records: ReturnType<typeof getRecords>,
  key: 'merchant' | 'countryTag',
  locale: Locale = 'zh',
) {
  const counts = new Map<string, number>();
  for (const post of records)
    counts.set(post[key], (counts.get(post[key]) || 0) + 1);
  const sortLocale = locale === 'en' ? 'en' : 'zh-CN';
  return [...counts]
    .map(([value, count]) => ({ value, count }))
    .sort(
      (a, b) => b.count - a.count || a.value.localeCompare(b.value, sortLocale),
    );
}

/** All directory metadata belongs to the posts collection, including archive references. */
export function getRecords(
  posts: CollectionEntry<'posts'>[],
  locale: Locale = 'zh',
) {
  const isEn = locale === 'en';
  const mapped = posts
    .filter(({ data }) => !data.draft)
    .map(({ id, data }) => ({
      id: data.recordId || id,
      title: isEn ? (data.en?.title ?? data.title) : data.title,
      description: isEn
        ? (data.en?.description ?? data.description ?? '')
        : data.description || '',
      verdict: isEn
        ? (data.en?.verdict ?? data.verdict ?? '')
        : data.verdict || '',
      reviewType: data.reviewType,
      reviewTypeLabel: getReviewTypeLabel(data.reviewType, locale),
      location: isEn ? (data.en?.location ?? data.location) : data.location,
      country: data.country,
      pinned: Boolean(data.pinned),
      date: data.publishedAt,
      publishedAt: data.publishedAt,
      updatedAt: data.updatedAt || '',
      testedAt: data.testedAt || '',
      href:
        data.kind === 'archive-reference'
          ? data.archiveSnapshot!
          : postPath({ id, data }, locale),
      external: data.kind === 'archive-reference',
      merchant: vendorDisplayName(data.vendor, locale),
      vendor: data.vendor,
      countryTag: data.country || 'unspecified',
    }));

  return rankPostsWithVendorPinCap(mapped).map(
    ({ item, chronoRank, pinCandidate, activePinned }) => ({
      ...item,
      pinned: activePinned,
      pinCandidate,
      chronoRank,
    }),
  );
}
