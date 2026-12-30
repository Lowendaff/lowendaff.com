import { HTML_LANG, SITE_DESCRIPTIONS, type Locale } from './i18n.ts';

/** Shared public identity. Review facts always come from Content Collections. */
export const siteIdentity = {
  name: 'LowEndAFF',
  description: SITE_DESCRIPTIONS.zh,
  descriptionEn: SITE_DESCRIPTIONS.en,
  logo: '/brand/lowendaff-avatar.jpg',
  defaultOgImage: '/og/default.png',
  defaultOgImageEn: '/og/en/default.png',
  sameAs: [
    'https://github.com/Lowendaff',
    'https://t.me/lowendaff_blog',
    'https://x.com/jam23ly',
  ],
};

export interface ArticleMetadata {
  publishedAt: string;
  updatedAt?: string;
  author: string;
  authorUrl?: string;
  tags?: string[];
  section?: string;
  license?: string;
  location?: string;
  country?: string;
}

export interface Breadcrumb {
  name: string;
  path: string;
}

export interface ListEntry {
  name: string;
  path: string;
}

export interface FaqEntry {
  question: string;
  answer: string;
}

export const toIsoDateTimeCst = (date: string) =>
  /^\d{4}-\d{2}-\d{2}$/.test(date) ? `${date}T00:00:00+08:00` : date;

export function structuredData({
  title,
  description,
  canonical,
  article,
  coverImage,
  breadcrumbs = [],
  items = [],
  faqs = [],
  locale = 'zh',
}: {
  title: string;
  description: string;
  canonical: URL;
  article?: ArticleMetadata;
  coverImage?: string;
  breadcrumbs?: Breadcrumb[];
  items?: ListEntry[];
  faqs?: FaqEntry[];
  locale?: Locale;
}) {
  const home = new URL('/', canonical).href;
  const siteUrl = new URL(locale === 'en' ? '/en/' : '/', canonical).href;
  const lang = HTML_LANG[locale];
  const publisher = `${home}#organization`;
  const website = `${siteUrl}#website`;
  const page = `${canonical.href}#webpage`;
  const breadcrumb = `${canonical.href}#breadcrumb`;
  const itemListId = `${canonical.href}#itemlist`;
  const faqId = `${canonical.href}#faq`;
  return {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'Organization',
        '@id': publisher,
        name: siteIdentity.name,
        url: home,
        logo: {
          '@type': 'ImageObject',
          url: new URL(siteIdentity.logo, home).href,
        },
        sameAs: siteIdentity.sameAs,
      },
      {
        '@type': 'WebSite',
        '@id': website,
        name: siteIdentity.name,
        url: siteUrl,
        inLanguage: lang,
        publisher: { '@id': publisher },
      },
      {
        '@type': 'WebPage',
        '@id': page,
        url: canonical.href,
        name: title,
        description,
        inLanguage: lang,
        isPartOf: { '@id': website },
        ...(breadcrumbs.length ? { breadcrumb: { '@id': breadcrumb } } : {}),
        ...(article
          ? { mainEntity: { '@id': `${canonical.href}#article` } }
          : items.length
            ? { mainEntity: { '@id': itemListId } }
            : {}),
        ...(!article && faqs.length ? { hasPart: [{ '@id': faqId }] } : {}),
      },
      ...(article
        ? [
            {
              '@type': 'BlogPosting',
              '@id': `${canonical.href}#article`,
              headline: title,
              description,
              url: canonical.href,
              datePublished: article.publishedAt,
              dateModified: article.updatedAt ?? article.publishedAt,
              author: {
                '@type': 'Person',
                name: article.author,
                ...(article.authorUrl ? { url: article.authorUrl } : {}),
              },
              publisher: { '@id': publisher },
              mainEntityOfPage: { '@id': page },
              inLanguage: lang,
              ...(article.license ? { license: article.license } : {}),
              ...(article.location
                ? {
                    contentLocation: {
                      '@type': 'Place',
                      name: article.location,
                      ...(article.country
                        ? {
                            address: {
                              '@type': 'PostalAddress',
                              addressCountry: article.country,
                            },
                          }
                        : {}),
                    },
                  }
                : {}),
              ...(article.section ? { articleSection: article.section } : {}),
              ...(article.tags?.length
                ? { keywords: article.tags.join(', ') }
                : {}),
              ...(coverImage ? { image: new URL(coverImage, home).href } : {}),
            },
          ]
        : []),
      ...(!article && items.length
        ? [
            {
              '@type': 'ItemList',
              '@id': itemListId,
              itemListOrder: 'https://schema.org/ItemListOrderDescending',
              numberOfItems: items.length,
              itemListElement: items.map((entry, index) => ({
                '@type': 'ListItem',
                position: index + 1,
                name: entry.name,
                url: new URL(entry.path, home).href,
              })),
            },
          ]
        : []),
      ...(breadcrumbs.length
        ? [
            {
              '@type': 'BreadcrumbList',
              '@id': breadcrumb,
              itemListElement: breadcrumbs.map((item, index) => ({
                '@type': 'ListItem',
                position: index + 1,
                name: item.name,
                item: new URL(item.path, home).href,
              })),
            },
          ]
        : []),
      ...(!article && faqs.length
        ? [
            {
              '@type': 'FAQPage',
              '@id': faqId,
              inLanguage: lang,
              isPartOf: { '@id': page },
              mainEntity: faqs.map((entry) => ({
                '@type': 'Question',
                name: entry.question,
                acceptedAnswer: {
                  '@type': 'Answer',
                  text: entry.answer,
                },
              })),
            },
          ]
        : []),
    ],
  };
}

/** Prevent content from closing an inline JSON-LD script. */
export const serializeJsonLd = (value: unknown) =>
  JSON.stringify(value).replace(/</g, '\\u003c');

/** Keep authored strings on one line and escape Markdown link labels. */
export const markdownText = (value: string) =>
  value.replace(/\s+/g, ' ').replace(/[\\`*_[\]<>]/g, '\\$&');
