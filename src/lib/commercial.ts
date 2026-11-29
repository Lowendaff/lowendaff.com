import { getCollection, type CollectionEntry } from 'astro:content';
import { vendorDisplayName, type Locale } from './i18n.ts';

export type AdCollection =
  | 'homeAds'
  | 'homeFeaturedAds'
  | 'articleTopAds'
  | 'articleBottomAds'
  | 'articleSidebarAds';
export type Ad = CollectionEntry<AdCollection>['data'] & { id: string };

export async function getAds(
  collection: AdCollection,
  locale: Locale = 'zh',
): Promise<Ad[]> {
  const isEn = locale === 'en';
  return (await getCollection(collection, ({ data }) => data.enabled))
    .sort((a, b) => a.data.order - b.data.order || a.id.localeCompare(b.id))
    .map(({ id, data }) => ({
      id,
      ...data,
      name: isEn
        ? (data.en?.name ?? vendorDisplayName(data.name, 'en'))
        : data.name,
      title: isEn ? (data.en?.title ?? data.title) : data.title,
      description: isEn
        ? (data.en?.description ?? data.description)
        : data.description,
      tags: isEn ? (data.en?.tags ?? data.tags) : data.tags,
    }));
}

export async function getSponsors(placement: 'article-sidebar') {
  return (
    await getCollection(
      'sponsors',
      ({ data }) => data.enabled && data.placements.includes(placement),
    )
  )
    .sort((a, b) => a.data.order - b.data.order || a.id.localeCompare(b.id))
    .map(({ id, data }) => ({ id, ...data }));
}
