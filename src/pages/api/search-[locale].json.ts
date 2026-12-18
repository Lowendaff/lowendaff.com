import type { APIRoute } from 'astro';
import flagpack from '@iconify-json/flagpack/icons.json';
import { locales, vendorZhAliases, type Locale } from '../../lib/i18n';
import { getPublishedEntries, postPath } from '../../lib/posts';
import { getReviewTypeLabel } from '../../lib/review-types';
import {
  cleanSearchTitle,
  normalizeCountryCode,
  type TitleSearchItem,
} from '../../lib/title-search';

const flagIcons = flagpack.icons as Record<string, { body: string }>;
const flagAliases: Record<string, string> = {
  uk: 'gb-ukm',
  gb: 'gb-ukm',
};

function resolveFlagUrl(country?: string): string | null {
  const normalized = (country ?? '').trim().toLowerCase();
  const key = flagAliases[normalized] ?? normalized;
  if (!key || key === 'unspecified' || !flagIcons[key]) return null;
  return `/flags/${key}.svg`;
}

export function getStaticPaths() {
  return locales.map((locale) => ({ params: { locale } }));
}

export const GET: APIRoute = async ({ params }) => {
  const locale = (params.locale === 'en' ? 'en' : 'zh') as Locale;
  const entries = await getPublishedEntries({ honorPinned: false });
  const items: TitleSearchItem[] = entries.map((post) => {
    const rawTitle =
      locale === 'en'
        ? (post.data.en?.title ?? post.data.title)
        : post.data.title;
    const external = post.data.kind === 'archive-reference';
    const aliases = vendorZhAliases(post.data.vendor, locale);
    return {
      title: cleanSearchTitle(rawTitle),
      href: external ? post.data.archiveSnapshot! : postPath(post, locale),
      external,
      country: normalizeCountryCode(post.data.country),
      flag: resolveFlagUrl(post.data.country),
      typeLabel: getReviewTypeLabel(post.data.reviewType, locale),
      date: post.data.publishedAt,
      ...(aliases.length > 0 ? { keywords: aliases } : {}),
    };
  });

  return new Response(`${JSON.stringify(items)}\n`, {
    headers: { 'Content-Type': 'application/json; charset=utf-8' },
  });
};
