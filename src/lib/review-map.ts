import { z } from 'astro/zod';
import { vendorDisplayName, type Locale } from './i18n.ts';
import { rankPostsWithVendorPinCap } from './post-sort.ts';
import type { ReviewType } from './review-types.ts';
import { normalizeEnglishReviewTitle } from './review-url.ts';
import {
  filterReviewPlaces,
  reviewPlaceHref,
  reviewPlaceId,
  type FilteredReviewPlace,
  type MapArticle,
  type MapReviewFilter,
  type ReviewPlace,
} from './review-map-client.ts';

export {
  filterReviewPlaces,
  reviewPlaceHref,
  reviewPlaceId,
  type FilteredReviewPlace,
  type MapArticle,
  type MapReviewFilter,
  type ReviewPlace,
};

/** City-level reference coordinates, never a datacenter's exact address. */
export const reviewGeoSchema = z
  .object({
    city: z.string().trim().min(1).max(80),
    latitude: z.number().min(-90).max(90),
    longitude: z.number().min(-180).max(180),
  })
  .strict();

interface MapPost {
  id?: string;
  data: {
    title: string;
    permalink?: string;
    vendor: string;
    country: string;
    location: string;
    publishedAt: string;
    testedAt?: string;
    pinned?: boolean;
    reviewType: ReviewType;
    kind: 'review' | 'archive-reference';
    draft: boolean;
    geo: z.infer<typeof reviewGeoSchema>;
    en?: {
      permalink?: string;
      title?: string;
      location?: string;
      city?: string;
    };
  };
}

export function buildReviewMap(posts: MapPost[], locale: Locale = 'zh') {
  const isEn = locale === 'en';
  const places = new Map<string, ReviewPlace>();
  const canonicalCheck = new Map<
    string,
    { latitude: number; longitude: number; enCity?: string }
  >();
  for (const post of posts) {
    const { data } = post;
    if (data.draft || data.kind !== 'review') continue;
    if (!data.permalink) throw new Error(`${data.title}: missing permalink`);
    const geo = reviewGeoSchema.parse(data.geo);
    const canonicalKey = reviewPlaceId(data.country, geo.city);
    const normalizedEnCity = data.en?.city?.trim();
    const seen = canonicalCheck.get(canonicalKey);
    if (seen) {
      if (
        Math.abs(seen.latitude - geo.latitude) > 0.05 ||
        Math.abs(seen.longitude - geo.longitude) > 0.05
      ) {
        throw new Error(
          `${data.title}: coordinate mismatch for ${data.country}/${geo.city} (${geo.latitude}, ${geo.longitude}) vs (${seen.latitude}, ${seen.longitude})`,
        );
      }
      if (
        seen.enCity &&
        normalizedEnCity &&
        seen.enCity.toLowerCase() !== normalizedEnCity.toLowerCase()
      ) {
        throw new Error(
          `${data.title}: English city mismatch for ${data.country}/${geo.city} ("${normalizedEnCity}" vs "${seen.enCity}")`,
        );
      }
      if (!seen.enCity && normalizedEnCity) {
        seen.enCity = normalizedEnCity;
      }
    } else {
      canonicalCheck.set(canonicalKey, {
        latitude: geo.latitude,
        longitude: geo.longitude,
        enCity: normalizedEnCity,
      });
    }
    const displayCity = isEn ? (data.en?.city ?? geo.city) : geo.city;
    const enHrefFallback = () => {
      if (data.en?.permalink) return data.en.permalink;
      const rawDate = (data.testedAt ?? data.publishedAt ?? '2026-01-01')
        .slice(0, 10)
        .replaceAll('-', '');
      const slug =
        normalizeEnglishReviewTitle(post.id ?? '') ||
        normalizeEnglishReviewTitle(data.title) ||
        'review';
      return `/en/reviews/${slug}-${rawDate}/`;
    };
    const article: MapArticle = {
      title: isEn ? (data.en?.title ?? data.title) : data.title,
      href: encodeURI(isEn ? enHrefFallback() : data.permalink),
      vendor: vendorDisplayName(data.vendor, locale),
      country: data.country,
      location: isEn ? (data.en?.location ?? data.location) : data.location,
      date: data.publishedAt,
      testedAt: data.testedAt,
      pinned: Boolean(data.pinned),
      reviewType: data.reviewType,
    };
    const id = reviewPlaceId(data.country, displayCity);
    const place = places.get(id) ?? {
      id,
      country: data.country,
      latitude: geo.latitude,
      longitude: geo.longitude,
      city: displayCity,
      articles: [],
    };
    place.articles.push(article);
    places.set(id, place);
  }
  for (const place of places.values()) {
    place.articles = rankPostsWithVendorPinCap(
      place.articles.map((article) => ({
        article,
        id: article.href,
        vendor: article.vendor,
        pinned: article.pinned,
        publishedAt: article.date,
        testedAt: article.testedAt,
      })),
    ).map(({ item, chronoRank, pinCandidate, activePinned }) => ({
      ...item.article,
      pinned: activePinned,
      pinCandidate,
      chronoRank,
    }));
  }
  const sortLocale = isEn ? 'en' : 'zh-CN';
  return {
    places: [...places.values()].sort(
      (a, b) =>
        b.articles.length - a.articles.length ||
        a.city.localeCompare(b.city, sortLocale),
    ),
  };
}
