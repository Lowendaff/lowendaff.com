import type { APIRoute } from 'astro';
import { vendorDisplayName } from '../../lib/i18n';
import { getPublishedPosts, postPath } from '../../lib/posts';
import { getReviewTypeLabel } from '../../lib/review-types';
import { markdownText, siteIdentity } from '../../lib/seo';
import { ipCheckLive, probeLive, siteIndexable } from '../../lib/site';
import { buildTopicHubs } from '../../lib/topic-hubs';
import {
  buildBgpVpsHub,
  buildChinaRoutesHub,
  buildLeasedLineVpsHub,
  buildNativeIpHub,
  buildPort25VpsHub,
  buildResidentialIpHub,
  buildStorageVpsHub,
  buildVpsTopicsDirectory,
} from '../../lib/feature-hubs';
import { buildMethodologyOverview } from '../../lib/methodology';

/** Optional English discovery aid; canonical HTML pages remain the source of truth. */
export const GET: APIRoute = async ({ site }) => {
  const posts = siteIndexable ? await getPublishedPosts() : [];
  const { allHubs } = buildTopicHubs(posts, 'en');
  const topicsDir = siteIndexable ? buildVpsTopicsDirectory(posts, 'en') : null;
  const resHub = siteIndexable ? buildResidentialIpHub(posts, 'en') : null;
  const nativeHub = siteIndexable ? buildNativeIpHub(posts, 'en') : null;
  const cnHub = siteIndexable ? buildChinaRoutesHub(posts, 'en') : null;
  const storageHub = siteIndexable ? buildStorageVpsHub(posts, 'en') : null;
  const port25Hub = siteIndexable ? buildPort25VpsHub(posts, 'en') : null;
  const bgpHub = siteIndexable ? buildBgpVpsHub(posts, 'en') : null;
  const leasedLineHub = siteIndexable
    ? buildLeasedLineVpsHub(posts, 'en')
    : null;
  const methodOverview = siteIndexable
    ? buildMethodologyOverview(posts, 'en')
    : null;
  const url = (path: string) => new URL(path, site).href;
  const lines = [
    `# ${siteIdentity.name} (English)`,
    '',
    `> ${siteIdentity.descriptionEn}`,
    '',
    ...(siteIndexable
      ? [
          '## Entry Points',
          '',
          `- [Home](${url('/en/')}): Global VPS & dedicated server benchmark archive.`,
          ...(topicsDir
            ? [
                `- [${markdownText(topicsDir.title)}](${url(topicsDir.path)}): ${markdownText(topicsDir.lead)}`,
              ]
            : []),
          ...(methodOverview
            ? [
                `- [${markdownText(methodOverview.title)}](${url(methodOverview.path)}): ${markdownText(methodOverview.lead)}`,
              ]
            : []),
          `- [Exotic Atlas](${url('/en/exotic/')}): Offbeat countries, submarine cables, and rare ASN benchmarks.`,
          `- [Globe Map](${url('/en/map/')}): Interactive 3D city-level benchmark locator.`,
          `- [Tag Cloud](${url('/en/tags/')}): Cross-filter benchmarks by provider, country, and server category.`,
          ...(ipCheckLive
            ? [
                `- [IP Quality](${url('/en/ip/')}): Check dual-stack IPv4 and IPv6 exit IPs across RIR allocation records, ISP/datacenter usage, fraud scores, and DNSBLs.`,
              ]
            : []),
          ...(probeLive
            ? [
                `- [Probe](${url('/en/probe/')}): Multi-vantage latency, packet-loss, and return-route network probe.`,
              ]
            : []),
          ...(resHub
            ? [
                `- [${markdownText(resHub.title)}](${url(resHub.path)}): ${markdownText(resHub.lead)}`,
              ]
            : []),
          ...(nativeHub
            ? [
                `- [${markdownText(nativeHub.title)}](${url(nativeHub.path)}): ${markdownText(nativeHub.lead)}`,
              ]
            : []),
          ...(cnHub
            ? [
                `- [${markdownText(cnHub.title)}](${url(cnHub.path)}): ${markdownText(cnHub.lead)}`,
              ]
            : []),
          ...(storageHub
            ? [
                `- [${markdownText(storageHub.title)}](${url(storageHub.path)}): ${markdownText(storageHub.lead)}`,
              ]
            : []),
          ...(port25Hub
            ? [
                `- [${markdownText(port25Hub.title)}](${url(port25Hub.path)}): ${markdownText(port25Hub.lead)}`,
              ]
            : []),
          ...(bgpHub
            ? [
                `- [${markdownText(bgpHub.title)}](${url(bgpHub.path)}): ${markdownText(bgpHub.lead)}`,
              ]
            : []),
          ...(leasedLineHub
            ? [
                `- [${markdownText(leasedLineHub.title)}](${url(leasedLineHub.path)}): ${markdownText(leasedLineHub.lead)}`,
              ]
            : []),
          ...allHubs.map(
            (hub) =>
              `- [${markdownText(hub.title)}](${url(hub.path)}): ${markdownText(hub.lead)}`,
          ),
          `- [Full Corpus (LLM Edition)](${url('/en/llms-full.txt')}): Complete English benchmark tables and ASN return-route summaries across all published reviews.`,
          `- [RSS Feed](${url('/en/rss.xml')}): English benchmark syndication feed.`,
          `- [Simplified Chinese AI Index](${url('/llms.txt')}): 中文版索引（zh-CN）。`,
          '',
          '## Citation & Licensing',
          '',
          'Every review publishes a canonical HTML page (with full per-hop masked traceroutes) alongside a concise Markdown mirror (`/en/ai/reviews/{id}.md`). Please cite the canonical URL and test date, distinguish advertised plan specs from measured results, and retain tool versions, units, protocols, and test vantage caveats.',
          'Original prose and structured tables are licensed under CC BY 4.0 (https://creativecommons.org/licenses/by/4.0/). Sponsored placements and Infrastructure Sponsors are commercial displays, never editorial endorsements.',
          '',
          '## Published Benchmarks',
          '',
          ...(posts.length
            ? posts.map((post) => {
                const { data } = post;
                const title = data.en?.title ?? data.title;
                const location = data.en?.location ?? data.location;
                const vendor = vendorDisplayName(data.vendor, 'en');
                const price = data.en?.price ?? data.price;
                const desc = data.en?.description ?? data.description;
                const verdict = data.en?.verdict ?? data.verdict;
                const metaParts = [
                  getReviewTypeLabel(data.reviewType, 'en'),
                  `${markdownText(location)} (${markdownText(vendor)})`,
                  ...(price ? [`From ${markdownText(price)}`] : []),
                ];
                const verdictPart = verdict
                  ? ` Key Verdict: ${markdownText(verdict)}`
                  : '';
                return `- [${markdownText(title)}](${url(postPath(post, 'en'))}): ${metaParts.join(' · ')}; ${markdownText(desc)}${verdictPart} Published ${data.publishedAt}${data.updatedAt ? `, updated ${data.updatedAt}` : ''} ([Raw Markdown](${url(`/en/ai/reviews/${post.id}.md`)})).`;
              })
            : ['No published benchmark records yet.']),
        ]
      : ['Indexing is disabled for this build.']),
    '',
  ];
  return new Response(lines.join('\n'), {
    headers: { 'Content-Type': 'text/plain; charset=utf-8' },
  });
};
