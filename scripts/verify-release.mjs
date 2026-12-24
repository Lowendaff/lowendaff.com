import assert from 'node:assert/strict';
import { readdir, readFile } from 'node:fs/promises';
import { validateConfig, validateIndex } from './indexnow-core.mjs';
import { pageFingerprint } from './build-search-index.mjs';

const root = new URL('../dist/', import.meta.url);
const indexable =
  process.argv.includes('--indexable') ||
  process.env.PUBLIC_SITE_INDEXABLE === 'true';
const read = (name) => readFile(new URL(name, root), 'utf8');
const analytics = JSON.parse(
  await readFile(
    new URL('../src/config/analytics.json', import.meta.url),
    'utf8',
  ),
);
const pages = [];
async function walk(directory = '') {
  for (const entry of await readdir(new URL(directory, root), {
    withFileTypes: true,
  })) {
    if (entry.isDirectory()) await walk(`${directory}${entry.name}/`);
    else if (entry.name.endsWith('.html'))
      pages.push(`${directory}${entry.name}`);
  }
}
await walk();
const sitemap = await read('sitemap.xml');
const urls = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map(
  (match) => match[1],
);
const searchConfig = validateConfig(
  JSON.parse(
    await readFile(
      new URL('../src/config/search-engines.json', import.meta.url),
      'utf8',
    ),
  ),
);
const searchIndex = validateIndex(
  JSON.parse(await read('search-index.json')),
  searchConfig.site,
);
assert.equal(searchIndex.indexable, indexable, 'Search index publication mode');
assert.deepEqual(
  new Set(Object.keys(searchIndex.entries)),
  new Set(urls),
  'Search index matches sitemap',
);
const htmlCache = new Map(
  await Promise.all(pages.map(async (file) => [file, await read(file)])),
);
const readCached = (file) => htmlCache.get(file) ?? read(file);
const imageHashCache = new Map();
await Promise.all(
  urls.map(async (url) => {
    const html = await readCached(
      new URL(url).pathname.slice(1) + 'index.html',
    );
    assert.equal(
      searchIndex.entries[url],
      await pageFingerprint(html, root, imageHashCache),
      'Search content fingerprint',
    );
  }),
);
const keyName = `${searchConfig.indexNow.key}.txt`;
if (indexable && searchConfig.indexNow.enabled)
  assert.equal(
    (await read(keyName)).trim(),
    searchConfig.indexNow.key,
    'Public IndexNow verification key',
  );
else
  await assert.rejects(
    read(keyName),
    { code: 'ENOENT' },
    'Preview excludes IndexNow key',
  );
const openSeoIndexNowKey = '2d5b83714a1f417187001b4fa72c449d';
assert.equal(
  (await read(`${openSeoIndexNowKey}.txt`)).trim(),
  openSeoIndexNowKey,
  'OpenSEO IndexNow verification key',
);
assert.equal(new Set(urls).size, urls.length, 'Unique sitemap URLs');
const pageSet = new Set(pages);
const errorPages = new Set(['404.html', 'en/404/index.html']);
for (const errFile of errorPages) {
  assert(pageSet.has(errFile), `Missing static 404 error page: ${errFile}`);
}
const extractHreflangMap = (html) => {
  const map = new Map();
  for (const match of html.matchAll(/<link\b[^>]*>/gi)) {
    const tag = match[0];
    const hreflang = tag.match(/\bhreflang="([^"]+)"/i)?.[1];
    const href = tag.match(/\bhref="([^"]+)"/i)?.[1];
    if (hreflang && href) map.set(hreflang, href);
  }
  return map;
};
const urlToPageFile = (href) => {
  const pathname = decodeURIComponent(new URL(href).pathname.slice(1));
  return pathname.endsWith('.html') ? pathname : `${pathname}index.html`;
};
const hreflangByFile = new Map();
const expectedUrls = new Set();
for (const file of pages) {
  const html = await readCached(file);
  const isEnPage = file.startsWith('en/');
  assert(!html.includes('mcp.figma.com'), `${file}: capture script leaked`);
  assert(
    !/http-equiv=["']refresh["']/i.test(html),
    `${file}: redirect page is not allowed`,
  );
  const pagePath = `/${file.replace(/index\.html$/, '')}`;
  const analyticsJson = html.match(
    /<script id="site-analytics-config" type="application\/json">([\s\S]*?)<\/script>/,
  )?.[1];
  const providers = analytics.providers.filter((provider) => provider.enabled);
  const shouldTrack =
    indexable &&
    analytics.enabled &&
    !analytics.excludePaths.includes(pagePath) &&
    providers.length > 0;
  assert.equal(
    Boolean(analyticsJson),
    shouldTrack,
    `${file}: analytics publication policy`,
  );
  if (analyticsJson)
    assert.deepEqual(
      JSON.parse(analyticsJson),
      { allowedHosts: analytics.allowedHosts, providers },
      `${file}: JSON-driven analytics`,
    );
  assert.match(
    html,
    /<link rel="canonical" href="https:\/\/lowendaff.com\//,
    file,
  );
  assert.match(
    html,
    isEnPage ? /<html[^>]*\blang="en"/ : /<html[^>]*\blang="zh-CN"/,
    `${file}: html lang`,
  );
  assert.match(
    html,
    isEnPage
      ? /property="og:locale"\s+content="en_US"/
      : /property="og:locale"\s+content="zh_CN"/,
    `${file}: og:locale`,
  );
  assert.match(html, /property="og:title"/, file);
  assert.match(
    html,
    isEnPage ? /href="\/en\/rss\.xml"/ : /href="\/rss\.xml"/,
    file,
  );
  assert(
    html.includes('data-search-open') &&
      html.includes('id="site-search-dialog"') &&
      html.includes(
        isEnPage
          ? 'data-search-endpoint="/api/search-en.json"'
          : 'data-search-endpoint="/api/search-zh.json"',
      ),
    `${file}: title search modal wiring`,
  );
  const policy =
    indexable &&
    !errorPages.has(file) &&
    !(
      ['tags/index.html', 'map/index.html'].includes(file) &&
      !pages.some((path) => path.startsWith('reviews/'))
    )
      ? 'index,follow'
      : 'noindex,nofollow';
  assert(
    html.includes(`name="robots" content="${policy}"`),
    `${file}: robots policy`,
  );
  const json = html.match(
    /<script type="application\/ld\+json">([\s\S]*?)<\/script>/,
  )?.[1];
  assert(json, `${file}: schema missing`);
  const schema = JSON.parse(json);
  assert.equal(schema['@context'], 'https://schema.org');
  const graph = schema['@graph'];
  for (const type of ['Organization', 'WebSite', 'WebPage'])
    assert.equal(
      graph.filter((node) => node['@type'] === type).length,
      1,
      `${file}: ${type}`,
    );
  const canonical = html.match(/<link rel="canonical" href="([^"]+)"/)?.[1];
  assert(
    canonical && !new URL(canonical).search && !new URL(canonical).hash,
    `${file}: clean canonical`,
  );
  const hreflangs = extractHreflangMap(html);
  const zhHref = hreflangs.get('zh-Hans');
  const enHref = hreflangs.get('en');
  const xDefaultHref = hreflangs.get('x-default');
  assert(zhHref && enHref && xDefaultHref, `${file}: hreflang links missing`);
  assert.equal(xDefaultHref, enHref, `${file}: x-default must point to en URL`);
  assert.equal(
    isEnPage ? enHref : zhHref,
    canonical,
    `${file}: self-referencing hreflang must match canonical`,
  );
  assert(
    pageSet.has(urlToPageFile(zhHref)),
    `${file}: missing zh-Hans target ${zhHref}`,
  );
  assert(
    pageSet.has(urlToPageFile(enHref)),
    `${file}: missing en target ${enHref}`,
  );
  hreflangByFile.set(file, { zhHref, enHref });
  assert.equal(
    graph.find((node) => node['@type'] === 'WebPage').url,
    canonical,
  );
  assert.equal(
    graph.find((node) => node['@type'] === 'WebPage').inLanguage,
    isEnPage ? 'en' : 'zh-CN',
    `${file}: WebPage.inLanguage`,
  );
  if (policy === 'index,follow') expectedUrls.add(canonical);
  for (const marker of [
    'name="description"',
    'property="og:description"',
    'name="twitter:description"',
    'property="og:locale"',
  ])
    assert(html.includes(marker), `${file}: ${marker}`);
  if (file.startsWith('reviews/') || file.startsWith('en/reviews/')) {
    const article = graph.find((node) => node['@type'] === 'BlogPosting');
    assert(article, `${file}: article schema missing`);
    assert.equal(article.url, canonical);
    assert.equal(article.inLanguage, isEnPage ? 'en' : 'zh-CN');
    assert(article.image, `${file}: BlogPosting.image missing`);
    assert.equal(
      article.license,
      'https://creativecommons.org/licenses/by/4.0/',
      `${file}: BlogPosting.license missing`,
    );
    assert(
      article.dateModified >= article.datePublished,
      `${file}: article date order`,
    );
    assert(article.author.name && article.publisher['@id']);
    assert(graph.some((node) => node['@type'] === 'BreadcrumbList'));
    assert(
      !html.includes('Generated at '),
      `${file}: removed timestamp returned`,
    );
    assert(!html.includes('展开全部'), `${file}: expand-all returned`);
  }
}
for (const [file, { zhHref, enHref }] of hreflangByFile) {
  const partnerFile = urlToPageFile(file.startsWith('en/') ? zhHref : enHref);
  const partner = hreflangByFile.get(partnerFile);
  assert(partner, `${file}: missing reciprocal partner ${partnerFile}`);
  assert.equal(partner.zhHref, zhHref, `${file}: reciprocal zh-Hans mismatch`);
  assert.equal(partner.enHref, enHref, `${file}: reciprocal en mismatch`);
}
const rss = await read('rss.xml');
const enRss = await read('en/rss.xml');
const robots = await read('robots.txt');
const llms = await read('llms.txt');
const llmsFull = await read('llms-full.txt');
const enLlms = await read('en/llms.txt');
const enLlmsFull = await read('en/llms-full.txt');
const zhTitleSearch = JSON.parse(await read('api/search-zh.json'));
const enTitleSearch = JSON.parse(await read('api/search-en.json'));
assert(
  Array.isArray(zhTitleSearch) && Array.isArray(enTitleSearch),
  'Title search endpoints must emit JSON arrays',
);
assert.equal(
  enTitleSearch.length,
  zhTitleSearch.length,
  'Bilingual title search endpoints must have matching item counts',
);
for (const [label, ogPath] of [
  ['Default OG card', 'og/default.png'],
  ['English Default OG card', 'og/en/default.png'],
]) {
  const ogBuf = await readFile(new URL(ogPath, root));
  assert.equal(
    ogBuf.subarray(0, 8).toString('hex'),
    '89504e470d0a1a0a',
    `${label} must be a valid PNG`,
  );
  assert.equal(ogBuf.readUInt32BE(16), 1200, `${label} PNG width`);
  assert.equal(ogBuf.readUInt32BE(20), 630, `${label} PNG height`);
}
await assert.rejects(
  read('_redirects'),
  { code: 'ENOENT' },
  'No legacy hosting rules',
);
await assert.rejects(
  read('feed/index.html'),
  { code: 'ENOENT' },
  'RSS is served only at /rss.xml',
);
for (const retired of [
  'reviews/100tb-cn2/index.html',
  'reviews/100tb-美国洛杉矶-cn2-vps-测试记录-20261007/index.html',
  'reviews/panstarcloud-singapore/index.html',
  'components/index.html',
]) {
  await assert.rejects(
    read(retired),
    { code: 'ENOENT' },
    `Retired page must not be generated: ${retired}`,
  );
}
assert.match(rss, /<rss version="2.0">/);
assert.match(enRss, /<rss version="2.0">/);
assert.match(enRss, /<language>en<\/language>/);
assert(
  !rss.includes('web.archive.org') && !enRss.includes('web.archive.org'),
  'RSS must only list locally rendered posts',
);
assert(llmsFull.length > 0 && enLlmsFull.length > 0, 'AI full mirrors present');
assert.equal(sitemap.includes('<loc>'), indexable, 'Sitemap publication mode');
assert.equal(robots.includes('Allow: /'), indexable, 'Robots publication mode');
assert.deepEqual(
  new Set(urls),
  expectedUrls,
  'Sitemap matches indexable canonical pages',
);
assert.equal(
  robots.includes('Sitemap: https://lowendaff.com/sitemap.xml'),
  indexable,
);
assert(!/priority|changefreq/.test(sitemap), 'No invented sitemap hints');
const reviewPages = pages.filter((path) => path.startsWith('reviews/'));
const enReviewPages = pages.filter((path) => path.startsWith('en/reviews/'));
assert.equal(
  enReviewPages.length,
  reviewPages.length,
  'English review pages must match Chinese review pages 1:1',
);
assert.equal(
  (rss.match(/<item>/g) || []).length,
  reviewPages.length,
  'RSS must match actual articles',
);
assert.equal(
  (enRss.match(/<item>/g) || []).length,
  enReviewPages.length,
  'English RSS must match English articles',
);
assert.equal(
  zhTitleSearch.filter((item) => !item.external).length,
  reviewPages.length,
  'Chinese title search index must match published review pages',
);
assert.equal(
  enTitleSearch.filter((item) => !item.external).length,
  enReviewPages.length,
  'English title search index must match published English review pages',
);
for (const [localeKey, list] of [
  ['zh', zhTitleSearch],
  ['en', enTitleSearch],
]) {
  for (const item of list) {
    assert(
      typeof item.title === 'string' && item.title.length > 0,
      `api/search-${localeKey}.json: non-empty title required`,
    );
    assert(
      typeof item.country === 'string' && /^([A-Z]{2})?$/.test(item.country),
      `api/search-${localeKey}.json: normalized ISO country required`,
    );
    if (!item.external) {
      const targetFile = `${decodeURIComponent(new URL(item.href, 'https://lowendaff.com').pathname.slice(1))}index.html`;
      assert(
        pageSet.has(targetFile),
        `api/search-${localeKey}.json: missing target page ${targetFile}`,
      );
    }
    if (item.flag !== null) {
      await readFile(new URL(item.flag.slice(1), root));
    }
  }
}
for (const file of [...reviewPages, ...enReviewPages]) {
  const isEnReview = file.startsWith('en/reviews/');
  const path = `/${file.replace(/index\.html$/, '')}`;
  const targetLlms = isEnReview ? enLlms : llms;
  assert.equal(
    targetLlms.includes(new URL(path, 'https://lowendaff.com').href),
    indexable,
    `${file}: AI directory policy`,
  );
  const html = await readCached(file);
  if (html.includes('id="routing"')) {
    assert(
      html.includes('https://www.nxtrace.org/') &&
        html.includes('https://github.com/nxtrace/NTrace-core'),
      `${file}: routing section must include NextTrace attribution`,
    );
  }
  if (indexable) {
    const schema = JSON.parse(
      html.match(
        /<script type="application\/ld\+json">([\s\S]*?)<\/script>/,
      )[1],
    );
    const article = schema['@graph'].find(
      (node) => node['@type'] === 'BlogPosting',
    );
    assert(
      sitemap.includes(
        `<loc>${new URL(path, 'https://lowendaff.com').href}</loc><lastmod>${article.dateModified}</lastmod>`,
      ),
      `${file}: lastmod uses authored dates`,
    );
  }
}
console.log(
  JSON.stringify(
    {
      indexable,
      htmlPages: pages.length,
      redirectPages: 0,
      rssItems: (rss.match(/<item>/g) || []).length,
      enRssItems: (enRss.match(/<item>/g) || []).length,
      sitemapUrls: (sitemap.match(/<loc>/g) || []).length,
      captureScriptAbsent: true,
      metadataValidated: true,
      hreflangValidated: true,
    },
    null,
    2,
  ),
);
