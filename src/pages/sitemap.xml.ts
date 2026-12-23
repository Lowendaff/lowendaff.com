import type { APIRoute } from 'astro';
import { getPublishedPosts, postPath } from '../lib/posts';
import { isExoticPost } from '../lib/exotic';
import { buildTopicHubs } from '../lib/topic-hubs';
import {
  buildBgpVpsHub,
  buildChinaRoutesHub,
  buildLeasedLineVpsHub,
  buildNativeIpHub,
  buildPort25VpsHub,
  buildResidentialIpHub,
  buildStorageVpsHub,
} from '../lib/feature-hubs';
import { escapeXml, siteIndexable } from '../lib/site';

const latestPostDate = (
  list: Awaited<ReturnType<typeof getPublishedPosts>>,
): string | undefined =>
  list
    .map(({ data }) => data.updatedAt ?? data.publishedAt)
    .sort()
    .at(-1);

export const GET: APIRoute = async ({ site }) => {
  const posts = siteIndexable ? await getPublishedPosts() : [];
  const { allHubs: zhHubs } = buildTopicHubs(posts, 'zh');
  const { allHubs: enHubs } = buildTopicHubs(posts, 'en');
  const zhResHub = siteIndexable ? buildResidentialIpHub(posts, 'zh') : null;
  const zhNativeHub = siteIndexable ? buildNativeIpHub(posts, 'zh') : null;
  const zhCnHub = siteIndexable ? buildChinaRoutesHub(posts, 'zh') : null;
  const zhStorageHub = siteIndexable ? buildStorageVpsHub(posts, 'zh') : null;
  const zhPort25Hub = siteIndexable ? buildPort25VpsHub(posts, 'zh') : null;
  const zhBgpHub = siteIndexable ? buildBgpVpsHub(posts, 'zh') : null;
  const zhLeasedLineHub = siteIndexable
    ? buildLeasedLineVpsHub(posts, 'zh')
    : null;
  const enResHub = siteIndexable ? buildResidentialIpHub(posts, 'en') : null;
  const enNativeHub = siteIndexable ? buildNativeIpHub(posts, 'en') : null;
  const enCnHub = siteIndexable ? buildChinaRoutesHub(posts, 'en') : null;
  const enStorageHub = siteIndexable ? buildStorageVpsHub(posts, 'en') : null;
  const enPort25Hub = siteIndexable ? buildPort25VpsHub(posts, 'en') : null;
  const enBgpHub = siteIndexable ? buildBgpVpsHub(posts, 'en') : null;
  const enLeasedLineHub = siteIndexable
    ? buildLeasedLineVpsHub(posts, 'en')
    : null;
  const latestAll = latestPostDate(posts);
  const latestExotic = latestPostDate(posts.filter(isExoticPost));
  const entries = siteIndexable
    ? [
        { path: '/', lastmod: latestAll },
        { path: '/topics/', lastmod: latestAll },
        { path: '/exotic/', lastmod: latestExotic },
        {
          path: '/residential-ip-vps/',
          lastmod: zhResHub?.lastmod || latestAll,
        },
        {
          path: '/native-ip-vps/',
          lastmod: zhNativeHub?.lastmod || latestAll,
        },
        {
          path: '/premium-network-vps/',
          lastmod: zhCnHub?.lastmod || latestAll,
        },
        {
          path: '/storage-vps/',
          lastmod: zhStorageHub?.lastmod || latestAll,
        },
        {
          path: '/port-25-vps/',
          lastmod: zhPort25Hub?.lastmod || latestAll,
        },
        {
          path: '/bgp-vps/',
          lastmod: zhBgpHub?.lastmod || latestAll,
        },
        {
          path: '/leased-line-vps/',
          lastmod: zhLeasedLineHub?.lastmod || latestAll,
        },
        ...(posts.length ? [{ path: '/map/', lastmod: latestAll }] : []),
        ...(posts.length ? [{ path: '/tags/', lastmod: latestAll }] : []),
        { path: '/ip/', lastmod: undefined },
        { path: '/probe/', lastmod: undefined },
        { path: '/ads/', lastmod: undefined },
        { path: '/methodology/', lastmod: latestAll },
        ...zhHubs.map((hub) => ({
          path: hub.path,
          lastmod: hub.lastmod || undefined,
        })),
        ...posts.map((post) => ({
          path: postPath(post, 'zh'),
          lastmod: post.data.updatedAt ?? post.data.publishedAt,
        })),
        { path: '/en/', lastmod: latestAll },
        { path: '/en/topics/', lastmod: latestAll },
        { path: '/en/exotic/', lastmod: latestExotic },
        {
          path: '/en/residential-ip-vps/',
          lastmod: enResHub?.lastmod || latestAll,
        },
        {
          path: '/en/native-ip-vps/',
          lastmod: enNativeHub?.lastmod || latestAll,
        },
        {
          path: '/en/premium-network-vps/',
          lastmod: enCnHub?.lastmod || latestAll,
        },
        {
          path: '/en/storage-vps/',
          lastmod: enStorageHub?.lastmod || latestAll,
        },
        {
          path: '/en/port-25-vps/',
          lastmod: enPort25Hub?.lastmod || latestAll,
        },
        {
          path: '/en/bgp-vps/',
          lastmod: enBgpHub?.lastmod || latestAll,
        },
        {
          path: '/en/leased-line-vps/',
          lastmod: enLeasedLineHub?.lastmod || latestAll,
        },
        { path: '/en/map/', lastmod: latestAll },
        { path: '/en/tags/', lastmod: latestAll },
        { path: '/en/ip/', lastmod: undefined },
        { path: '/en/probe/', lastmod: undefined },
        { path: '/en/ads/', lastmod: undefined },
        { path: '/en/methodology/', lastmod: latestAll },
        ...enHubs.map((hub) => ({
          path: hub.path,
          lastmod: hub.lastmod || undefined,
        })),
        ...posts.map((post) => ({
          path: postPath(post, 'en'),
          lastmod: post.data.updatedAt ?? post.data.publishedAt,
        })),
      ]
    : [];
  return new Response(
    `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${entries.map(({ path, lastmod }) => `  <url><loc>${escapeXml(new URL(path, site).href)}</loc>${lastmod ? `<lastmod>${lastmod}</lastmod>` : ''}</url>`).join('\n')}\n</urlset>\n`,
    { headers: { 'Content-Type': 'application/xml; charset=utf-8' } },
  );
};
