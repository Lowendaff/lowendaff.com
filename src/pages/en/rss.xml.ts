import type { APIRoute } from 'astro';
import { vendorDisplayName } from '../../lib/i18n';
import { getPublishedPosts, postPath } from '../../lib/posts';
import { countryLabel } from '../../lib/records';
import { getReviewTypeLabel } from '../../lib/review-types';
import { escapeXml as xml } from '../../lib/site';

export const GET: APIRoute = async ({ site }) => {
  const posts = await getPublishedPosts({ honorPinned: false });
  const enHome = new URL('/en/', site).href;
  const items = posts
    .map((post) => {
      const { data } = post;
      const url = xml(new URL(postPath(post, 'en'), site).href);
      const title = data.en?.title ?? data.title;
      const desc = data.en?.description ?? data.description;
      const verdict = data.en?.verdict ?? data.verdict;
      const summary = verdict ? `${desc} Key Verdict: ${verdict}` : desc;
      const categories = [
        ...new Set(
          [
            getReviewTypeLabel(data.reviewType, 'en'),
            data.country ? countryLabel(data.country, 'en') : '',
            vendorDisplayName(data.vendor, 'en'),
            ...(data.en?.tags ?? data.tags),
          ].filter(Boolean),
        ),
      ]
        .map((cat) => `<category>${xml(cat)}</category>`)
        .join('');
      return `<item><title>${xml(title)}</title><link>${url}</link><guid isPermaLink="true">${url}</guid><description>${xml(summary)}</description>${categories}<pubDate>${new Date(`${data.publishedAt}T00:00:00+08:00`).toUTCString()}</pubDate></item>`;
    })
    .join('');
  return new Response(
    `<?xml version="1.0" encoding="UTF-8"?><rss version="2.0"><channel><title>LowEndAFF (English)</title><link>${xml(enHome)}</link><description>Independent global VPS and dedicated server benchmarks backed by reproducible data.</description><language>en</language>${items}</channel></rss>`,
    { headers: { 'Content-Type': 'application/rss+xml; charset=utf-8' } },
  );
};
