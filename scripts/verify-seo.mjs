import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  structuredData,
  serializeJsonLd,
  markdownText,
  toIsoDateTimeCst,
} from '../src/lib/seo.ts';
import { buildTopicHubs } from '../src/lib/topic-hubs.ts';
import {
  buildBgpVpsHub,
  buildChinaRoutesHub,
  buildLeasedLineVpsHub,
  buildNativeIpHub,
  buildPort25VpsHub,
  buildResidentialIpHub,
  buildStorageVpsHub,
  buildVpsTopicsDirectory,
  getFeatureHubLinks,
  postQualifiesForBgpVpsHub,
  postQualifiesForChinaRoutesHub,
  postQualifiesForLeasedLineHub,
  postQualifiesForPort25VpsHub,
  postQualifiesForStorageVpsHub,
} from '../src/lib/feature-hubs.ts';
import { buildMethodologyOverview } from '../src/lib/methodology.ts';
import { buildShareLinks } from '../src/lib/share.ts';
import {
  defaultAlternatePath,
  localeFromPathname,
  localePath,
  vendorDisplayName,
  vendorZhAliases,
} from '../src/lib/i18n.ts';
import {
  comparePostOrder,
  parseReviewTimestampMs,
  rankPostsWithVendorPinCap,
  resolveRandomPinnedOrder,
  shufflePinnedItems,
} from '../src/lib/post-sort.ts';
import {
  cleanSearchTitle,
  decodeFlagEmoji,
  parseSearchQuery,
  searchTitleItems,
  segmentTitleHighlights,
  tokenizeQuery,
} from '../src/lib/title-search.ts';

test('Article graph links real authorship, dates, publisher, canonical page and breadcrumbs', () => {
  const canonical = new URL('https://lowendaff.com/reviews/example/');
  const schema = structuredData({
    title: 'Example VPS',
    description: 'Measured results',
    canonical,
    article: {
      publishedAt: '2026-10-01',
      updatedAt: '2026-11-09',
      author: 'Writer',
      authorUrl: 'https://example.com/author/',
      tags: ['VPS'],
      section: 'VPS 测评',
    },
    coverImage: '/archive-assets/example.jpg',
    breadcrumbs: [
      { name: '首页', path: '/' },
      { name: 'Example', path: canonical.pathname },
    ],
  });
  const graph = schema['@graph'];
  const article = graph.find((item) => item['@type'] === 'BlogPosting');
  assert.equal(article.dateModified, '2026-11-09');
  assert.equal(article.datePublished, '2026-10-01');
  assert.equal(article.author.url, 'https://example.com/author/');
  assert.equal(
    article.image,
    'https://lowendaff.com/archive-assets/example.jpg',
  );
  assert.equal(article.mainEntityOfPage['@id'], `${canonical.href}#webpage`);
  assert(graph.some((item) => item['@id'] === article.publisher['@id']));
  assert.deepEqual(
    graph
      .find((item) => item['@type'] === 'BreadcrumbList')
      .itemListElement.map((item) => item.position),
    [1, 2],
  );
  assert(!JSON.stringify(schema).includes('SearchAction'));
  assert(!JSON.stringify(schema).includes('aggregateRating'));
});

test('Unchanged articles retain publication date and do not invent a cover or author profile', () => {
  const schema = structuredData({
    title: 'Example',
    description: 'Result',
    canonical: new URL('https://lowendaff.com/reviews/example/'),
    article: { publishedAt: '2026-10-01', author: 'Writer' },
  });
  const article = schema['@graph'].find(
    (item) => item['@type'] === 'BlogPosting',
  );
  assert.equal(article.dateModified, article.datePublished);
  assert.equal(article.image, undefined);
  assert.equal(article.author.url, undefined);
});

test('JSON-LD round trips hostile content without closing its script element', () => {
  const input = { headline: '</script><script>alert(1)</script> & "测试"' };
  const encoded = serializeJsonLd(input);
  assert(!encoded.includes('<'));
  assert.deepEqual(JSON.parse(encoded), input);
});

test('AI index labels cannot introduce a second line or an unescaped link', () => {
  assert.equal(
    markdownText('Vendor\n[link](x) <script>'),
    'Vendor \\[link\\](x) \\<script\\>',
  );
});

test('Article license, contentLocation, CST ISO datetime and directory ItemList stay truthful', () => {
  assert.equal(toIsoDateTimeCst('2026-11-27'), '2026-11-27T00:00:00+08:00');
  const articleGraph = structuredData({
    title: 'Panama VPS',
    description: 'Measured results',
    canonical: new URL('https://lowendaff.com/reviews/panama/'),
    article: {
      publishedAt: '2026-11-27',
      author: 'jam',
      license: 'https://creativecommons.org/licenses/by/4.0/',
      location: '巴拿马巴拿马城',
      country: 'PA',
    },
  })['@graph'];
  const postNode = articleGraph.find((item) => item['@type'] === 'BlogPosting');
  assert.equal(
    postNode.license,
    'https://creativecommons.org/licenses/by/4.0/',
  );
  assert.equal(postNode.contentLocation.name, '巴拿马巴拿马城');
  assert.equal(postNode.contentLocation.address.addressCountry, 'PA');

  const listGraph = structuredData({
    title: 'VPS 测评',
    description: 'List',
    canonical: new URL('https://lowendaff.com/vps/'),
    items: [{ name: 'Panama VPS', path: '/reviews/panama/' }],
  })['@graph'];
  const listNode = listGraph.find((item) => item['@type'] === 'ItemList');
  assert.equal(listNode.numberOfItems, 1);
  assert.equal(
    listNode.itemListElement[0].url,
    'https://lowendaff.com/reviews/panama/',
  );
});

test('Topic hubs enforce quality thresholds before emitting crawlable country or vendor pages', () => {
  const makePost = (id, country, vendor, reviewType = 'vps') => ({
    id,
    data: {
      kind: 'review',
      draft: false,
      reviewType,
      title: `${vendor} ${country} VPS 测试记录`,
      permalink: `/reviews/${id}-20261127/`,
      description: '实测记录',
      vendor,
      country,
      location: country,
      geo: { city: country, latitude: 22.28, longitude: 114.17 },
      publishedAt: '2026-11-27',
    },
  });

  const single = buildTopicHubs([makePost('one', 'HK', 'GoMami')]);
  assert.deepEqual(
    single.typeHubs.map((h) => h.path),
    ['/vps/'],
  );
  assert.equal(single.countryHubs.length, 0);
  assert.deepEqual(
    single.vendorHubs.map((h) => h.path),
    ['/vendors/gomami/'],
  );
  assert.equal(single.countryHubHref('HK'), '/tags/?country=HK');
  assert.equal(single.vendorHubHref('GoMami'), '/vendors/gomami/');

  const multi = buildTopicHubs([
    makePost('one', 'HK', 'GoMami'),
    makePost('two', 'HK', 'GoMami'),
  ]);
  assert.deepEqual(
    multi.countryHubs.map((h) => h.path),
    ['/countries/hk/'],
  );
  assert.deepEqual(
    multi.vendorHubs.map((h) => h.path),
    ['/vendors/gomami/'],
  );
  assert.equal(multi.countryHubHref('HK'), '/countries/hk/');
  assert.equal(multi.vendorHubHref('GoMami'), '/vendors/gomami/');
});

test('Social share links encode Twitter and Telegram intents safely and clamp long verdicts', () => {
  const canonical = encodeURI(
    'https://lowendaff.com/reviews/funom-越南胡志明市-vps-测试记录-20261127/',
  );
  const links = buildShareLinks({
    title: '🇻🇳 Funom 越南胡志明市 VPS 测试记录',
    url: canonical,
    price: '$1.49 / 月',
    verdict: `${'越南原生商业 IP 解锁 Netflix 与 YouTube Premium，移动直连 49ms，'.repeat(5)}#tag & ?x=1`,
  });
  assert.equal(links.shareTitle, 'Funom 越南胡志明市 VPS 测试记录');
  assert.equal(
    links.readableUrl,
    'https://lowendaff.com/reviews/funom-越南胡志明市-vps-测试记录-20261127/',
  );
  const tw = new URL(links.twitterHref);
  assert.equal(tw.origin + tw.pathname, 'https://twitter.com/intent/tweet');
  assert.equal(tw.searchParams.get('url'), canonical);
  const text = tw.searchParams.get('text') ?? '';
  assert(text.startsWith('Funom 越南胡志明市 VPS 测试记录（$1.49 / 月） — '));
  assert(text.endsWith('…'));
  assert([...text].length <= 135);

  const tg = new URL(links.telegramHref);
  assert.equal(tg.origin + tg.pathname, 'https://t.me/share/url');
  assert.equal(tg.searchParams.get('url'), canonical);
});

test('Post ordering honors pinned posts first and strictly sorts timestamps with CST timezone awareness', () => {
  // CST must be interpreted as UTC+8 (not US Central UTC-6): 2026-11-27 08:00 CST === 2026-11-27 00:00 UTC
  assert.equal(
    parseReviewTimestampMs('2026-11-27 08:00 CST'),
    parseReviewTimestampMs('2026-11-27 00:00 UTC'),
  );

  const items = [
    {
      id: 'ccihosting-pa-vps',
      pinned: false,
      publishedAt: '2026-11-27',
      testedAt: '2026-11-27 02:37 CST',
    },
    {
      id: 'gomami-hkg-turin-vps',
      pinned: true,
      publishedAt: '2026-11-25',
      updatedAt: '2026-11-26',
      testedAt: '2026-11-26 23:56 CST',
    },
    {
      id: 'viafacil-ar-vps',
      pinned: false,
      publishedAt: '2026-11-27',
      testedAt: '2026-11-27 01:19 CST',
    },
    {
      id: 'funom-vn-vps',
      pinned: false,
      publishedAt: '2026-11-27',
      testedAt: '2026-11-27 06:36 CST',
    },
  ];

  assert.deepEqual(
    [...items].sort((a, b) => comparePostOrder(a, b)).map((x) => x.id),
    [
      'gomami-hkg-turin-vps',
      'funom-vn-vps',
      'ccihosting-pa-vps',
      'viafacil-ar-vps',
    ],
  );
  assert.deepEqual(
    [...items]
      .sort((a, b) => comparePostOrder(a, b, { honorPinned: false }))
      .map((x) => x.id),
    [
      'funom-vn-vps',
      'ccihosting-pa-vps',
      'viafacil-ar-vps',
      'gomami-hkg-turin-vps',
    ],
  );
});

test('shufflePinnedItems randomizes pinned posts while preserving unpinned chronological order', () => {
  const sorted = [
    { id: 'mejiro-hk-arm', pinned: true },
    { id: 'gomami-hkg-turin-vps', pinned: true },
    { id: 'linkdata-iq-erbil-vps', pinned: false },
    { id: 'metrovps-bd-dhaka-vps', pinned: false },
  ];

  // Deterministic RNG 0.0 -> swaps index 1 with index 0
  assert.deepEqual(
    shufflePinnedItems(sorted, () => 0).map((x) => x.id),
    [
      'gomami-hkg-turin-vps',
      'mejiro-hk-arm',
      'linkdata-iq-erbil-vps',
      'metrovps-bd-dhaka-vps',
    ],
  );
  // Deterministic RNG 0.99 -> keeps index 1 at index 1
  assert.deepEqual(
    shufflePinnedItems(sorted, () => 0.99).map((x) => x.id),
    [
      'mejiro-hk-arm',
      'gomami-hkg-turin-vps',
      'linkdata-iq-erbil-vps',
      'metrovps-bd-dhaka-vps',
    ],
  );

  // Single pinned or zero pinned items remain stable
  assert.deepEqual(
    shufflePinnedItems([
      { id: 'only-pin', pinned: true },
      { id: 'unpin-1', pinned: false },
    ]).map((x) => x.id),
    ['only-pin', 'unpin-1'],
  );
});

test('Per-vendor multi-pin cap picks exactly 1 random pinned post per vendor and returns others to chronological slots', () => {
  const raw = [
    {
      id: 'nnc-lax',
      vendor: 'nnc',
      pinned: true,
      publishedAt: '2026-11-28',
      testedAt: '2026-11-28 10:00 CST',
    },
    {
      id: 'starrydns-osaka',
      vendor: 'StarryDNS',
      pinned: false,
      publishedAt: '2026-11-28',
      testedAt: '2026-11-28 15:00 CST',
    },
    {
      id: 'nnc-tyo',
      vendor: 'NNC',
      pinned: true,
      publishedAt: '2026-11-28',
      testedAt: '2026-11-28 20:00 CST',
    },
    {
      id: 'gomami-hkg',
      vendor: 'GoMami',
      pinned: true,
      publishedAt: '2026-11-25',
      testedAt: '2026-11-26 23:56 CST',
    },
    {
      id: 'nnc-sg',
      vendor: ' NNC ',
      pinned: true,
      publishedAt: '2026-11-28',
      testedAt: '2026-11-28 12:00 CST',
    },
    {
      id: 'mejiro-hk',
      vendor: 'MEJIRO Network',
      pinned: true,
      publishedAt: '2026-11-29',
      testedAt: '2026-11-29 14:05 CST',
    },
  ];

  // Build-time deterministic ranking: at most 1 activePinned per vendor (newest),
  // while nnc-sg and nnc-lax keep pinCandidate=true, activePinned=false in chronological order
  const ranked = rankPostsWithVendorPinCap(raw);
  assert.deepEqual(
    ranked.map((r) => ({
      id: r.item.id,
      active: r.activePinned,
      cand: r.pinCandidate,
      chrono: r.chronoRank,
    })),
    [
      { id: 'mejiro-hk', active: true, cand: true, chrono: 0 },
      { id: 'nnc-tyo', active: true, cand: true, chrono: 1 },
      { id: 'gomami-hkg', active: true, cand: true, chrono: 5 },
      { id: 'starrydns-osaka', active: false, cand: false, chrono: 2 },
      { id: 'nnc-sg', active: false, cand: true, chrono: 3 },
      { id: 'nnc-lax', active: false, cand: true, chrono: 4 },
    ],
  );

  // Client-side Scheme A across 400 random draws
  const buildRendered = ranked.map((r) => ({
    id: r.item.id,
    vendor: r.item.vendor,
    pinCandidate: r.pinCandidate,
    chronoRank: r.chronoRank,
  }));

  let seed = 123456789;
  const rng = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 0x100000000;
  };

  const seenNncWinners = new Set();
  const seenVendorTopOrders = new Set();

  for (let i = 0; i < 400; i++) {
    const out = resolveRandomPinnedOrder(buildRendered, rng);
    assert.equal(out.length, 6);

    const top3 = out.slice(0, 3);
    const bottom3 = out.slice(3);
    assert.ok(top3.every((x) => x.activePinned === true));
    assert.ok(bottom3.every((x) => x.activePinned === false));

    const topVendors = top3.map((x) => x.item.vendor.trim().toLowerCase());
    assert.equal(new Set(topVendors).size, 3);
    seenVendorTopOrders.add(topVendors.join('>'));

    const nncWinner = top3.find(
      (x) => x.item.vendor.trim().toLowerCase() === 'nnc',
    );
    assert.ok(nncWinner);
    seenNncWinners.add(nncWinner.item.id);

    // Non-winning NNC candidates and unpinned posts must strictly follow chronological rank
    for (let j = 1; j < bottom3.length; j++) {
      assert.ok(
        bottom3[j - 1].item.chronoRank < bottom3[j].item.chronoRank,
        `Expected strictly ascending chronoRank in normal list: ${JSON.stringify(bottom3)}`,
      );
    }

    // Specifically, when nnc-lax (chronoRank 4) wins, nnc-tyo (1) must appear BEFORE starrydns-osaka (2) and nnc-sg (3) AFTER!
    if (nncWinner.item.id === 'nnc-lax') {
      assert.deepEqual(
        bottom3.map((x) => x.item.id),
        ['nnc-tyo', 'starrydns-osaka', 'nnc-sg'],
      );
    }
  }

  assert.deepEqual([...seenNncWinners].sort(), [
    'nnc-lax',
    'nnc-sg',
    'nnc-tyo',
  ]);
  assert.equal(seenVendorTopOrders.size, 6);
});

test('Bilingual English structured data, topic hubs, share intents and path helpers stay aligned', () => {
  assert.equal(localeFromPathname('/'), 'zh');
  assert.equal(localeFromPathname('/reviews/example/'), 'zh');
  assert.equal(localeFromPathname('/en/'), 'en');
  assert.equal(localeFromPathname('/en/reviews/example/'), 'en');
  assert.equal(localePath('/', 'en'), '/en/');
  assert.equal(localePath('/map/', 'en'), '/en/map/');
  assert.equal(localePath('/en/map/', 'zh'), '/map/');
  assert.equal(defaultAlternatePath('/exotic/', 'zh'), '/en/exotic/');
  assert.equal(defaultAlternatePath('/en/exotic/', 'en'), '/exotic/');
  assert.equal(vendorDisplayName('物语云', 'en'), 'WuyuIDC');
  assert.equal(vendorDisplayName('弘速云', 'en'), 'Hosuyun');
  assert.equal(vendorDisplayName('物语云', 'zh'), '物语云');

  const enCanonical = new URL(
    'https://lowendaff.com/en/reviews/snapstack-ams-20261129/',
  );
  const enGraph = structuredData({
    title: 'SnapStack Amsterdam VPS Benchmark Review',
    description: 'Measured results in Amsterdam.',
    canonical: enCanonical,
    locale: 'en',
    article: {
      publishedAt: '2026-11-29',
      author: 'jam',
      section: 'VPS Benchmarks',
      location: 'Amsterdam, Netherlands',
      country: 'NL',
    },
    breadcrumbs: [
      { name: 'Benchmarks', path: '/en/' },
      { name: 'VPS Benchmarks', path: '/en/vps/' },
    ],
  })['@graph'];
  assert.equal(
    enGraph.find((item) => item['@type'] === 'WebSite').inLanguage,
    'en',
  );
  assert.equal(
    enGraph.find((item) => item['@type'] === 'WebSite').url,
    'https://lowendaff.com/en/',
  );
  assert.equal(
    enGraph.find((item) => item['@type'] === 'WebPage').inLanguage,
    'en',
  );
  assert.equal(
    enGraph.find((item) => item['@type'] === 'BlogPosting').inLanguage,
    'en',
  );

  const makePost = (id, country, vendor, reviewType = 'vps') => ({
    id,
    data: {
      kind: 'review',
      draft: false,
      reviewType,
      title: `${vendor} ${country} VPS 测试记录`,
      permalink: `/reviews/${id}-20261129/`,
      description: '实测记录',
      vendor,
      country,
      location: country,
      geo: { city: country, latitude: 22.28, longitude: 114.17 },
      publishedAt: '2026-11-29',
      en: {
        permalink: `/en/reviews/${id}-20261129/`,
        title: `${vendor} ${country} VPS Benchmark Review`,
        description: 'Measured results.',
        location: country,
      },
    },
  });

  const singleEn = buildTopicHubs([makePost('one', 'HK', '物语云')], 'en');
  assert.deepEqual(
    singleEn.typeHubs.map((h) => h.path),
    ['/en/vps/'],
  );
  assert.equal(singleEn.countryHubHref('HK'), '/en/tags/?country=HK');
  assert.equal(singleEn.vendorHubHref('物语云'), '/en/vendors/wuyuidc/');

  const multiEn = buildTopicHubs(
    [makePost('one', 'HK', '物语云'), makePost('two', 'HK', '物语云')],
    'en',
  );
  assert.equal(multiEn.countryHubHref('HK'), '/en/countries/hk/');
  assert.equal(multiEn.vendorHubHref('物语云'), '/en/vendors/wuyuidc/');

  const enShare = buildShareLinks(
    {
      title: '🇳🇱 SnapStack Amsterdam VPS Benchmark Review',
      url: enCanonical.href,
      price: '$6.50 / mo',
      verdict: 'Dual-ISP residential/clean ASN with 9990X single-core.',
    },
    'en',
  );
  const twText = new URL(enShare.twitterHref).searchParams.get('text') ?? '';
  assert(
    twText.startsWith(
      'SnapStack Amsterdam VPS Benchmark Review ($6.50 / mo) — ',
    ),
  );
});

test('Title search cleans flags, ranks multi-token title matches deterministically and highlights safely', () => {
  assert.equal(
    cleanSearchTitle('🇭🇰 GoMami 香港（CN2）VPS 测试记录'),
    'GoMami 香港CN2VPS 测试记录',
  );
  assert.deepEqual(tokenizeQuery('  GoMami   香港  gomami '), [
    'GoMami',
    '香港',
  ]);

  const items = [
    {
      title: 'StarryDNS 日本大阪 VPS 测试记录',
      href: '/reviews/starrydns-20261128/',
      external: false,
      country: 'JP',
      flag: '/flags/jp.svg',
      typeLabel: 'VPS',
      date: '2026-11-28',
    },
    {
      title: 'NNC 日本东京 TYO.Std VPS 测试记录',
      href: '/reviews/nnc-tyo-20261127/',
      external: false,
      country: 'JP',
      flag: '/flags/jp.svg',
      typeLabel: 'VPS',
      date: '2026-11-27',
    },
    {
      title: '日本东京 GoMami JPN.Pulse VPS 测试记录',
      href: '/reviews/gomami-jpn-20261126/',
      external: false,
      country: 'JP',
      flag: '/flags/jp.svg',
      typeLabel: 'VPS',
      date: '2026-11-26',
    },
    {
      title: 'MAXKO Hosting 波斯尼亚和黑塞哥维那萨拉热窝 VPS 测试记录',
      href: '/reviews/maxko-ba-20261130/',
      external: false,
      country: 'BA',
      flag: '/flags/ba.svg',
      typeLabel: 'VPS',
      date: '2026-11-30',
    },
    {
      title: 'Kuroit London UK VPS Benchmark Review',
      href: '/en/reviews/kuroit-uk-20261125/',
      external: false,
      country: 'UK',
      flag: '/flags/gb-ukm.svg',
      typeLabel: 'VPS',
      date: '2026-11-25',
    },
  ];

  // Empty query returns recent items capped by emptyLimit.
  assert.deepEqual(
    searchTitleItems(items, '   ', { emptyLimit: 2 }).map((i) => i.href),
    ['/reviews/starrydns-20261128/', '/reviews/nnc-tyo-20261127/'],
  );

  // Prefix phrase match ranks ahead of mid-title phrase match; non-matching items excluded.
  assert.deepEqual(
    searchTitleItems(items, '日本东京').map((i) => i.href),
    ['/reviews/gomami-jpn-20261126/', '/reviews/nnc-tyo-20261127/'],
  );

  // Multi-token out-of-order title matching works case-insensitively.
  assert.deepEqual(
    searchTitleItems(items, 'vps starrydns 大阪').map((i) => i.href),
    ['/reviews/starrydns-20261128/'],
  );

  // Flag emoji search decodes Regional Indicator pairs (standalone, glued to title text, UK/GB alias, and unmatched).
  assert.equal(decodeFlagEmoji('🇧🇦'), 'BA');
  assert.deepEqual(parseSearchQuery('🇯🇵GoMami'), {
    tokens: ['GoMami'],
    countries: ['JP'],
    active: true,
  });
  assert.deepEqual(
    searchTitleItems(items, '🇧🇦').map((i) => i.href),
    ['/reviews/maxko-ba-20261130/'],
  );
  assert.deepEqual(
    searchTitleItems(items, '🇯🇵GoMami').map((i) => i.href),
    ['/reviews/gomami-jpn-20261126/'],
  );
  assert.deepEqual(
    searchTitleItems(items, '🇬🇧').map((i) => i.href),
    ['/en/reviews/kuroit-uk-20261125/'],
  );
  assert.deepEqual(searchTitleItems(items, '🇫🇷'), []);

  // Highlighting merges adjacent/overlapping hits and safely escapes regex metacharacters.
  assert.deepEqual(
    segmentTitleHighlights('GoMami [HKG.Turin] (VPS)', 'go mami [hkg]'),
    [
      { text: 'GoMami', match: true },
      { text: ' [HKG.Turin] (VPS)', match: false },
    ],
  );
  assert.deepEqual(segmentTitleHighlights('C++ (10Gbps) VPS', 'c++ (10gbps)'), [
    { text: 'C++', match: true },
    { text: ' ', match: false },
    { text: '(10Gbps)', match: true },
    { text: ' VPS', match: false },
  ]);
});

test('Vendor topic hubs derive comparison rows, buying summary, and SERP-fit descriptions from post data', () => {
  const samplePosts = [
    {
      id: 'evoxt-jp-osaka-premium-vps',
      data: {
        kind: 'review',
        draft: false,
        pinned: true,
        reviewType: 'vps',
        title: 'Evoxt 日本大阪 Premium VPS 测试记录',
        permalink: '/reviews/evoxt-日本大阪-premium-vps-测试记录-20261216/',
        description: '大阪实测',
        vendor: 'Evoxt',
        country: 'JP',
        location: '日本大阪',
        geo: { city: '大阪', latitude: 34.6937, longitude: 135.5023 },
        publishedAt: '2026-12-16',
        testedAt: '2026-12-16 22:21 CST',
        price: '$2.99 / 月起',
        coupon: 'AFF160-lowendaff',
        affiliate: true,
        purchaseUrl: 'https://console.evoxt.com/aff.php?aff=160',
        tags: ['日本', '大陆优化'],
        terms:
          '全系标配每周自动异地备份；新用户享 7 天退款保障；支持 Credit Card、PayPal 与 AliPay',
        en: {
          permalink:
            '/en/reviews/evoxt-osaka-japan-premium-vps-benchmark-review-20261216/',
          title: 'Evoxt Osaka Japan Premium VPS Benchmark Review',
          description: 'Osaka benchmark',
          location: 'Osaka, Japan',
          city: 'Osaka',
          tags: ['Japan', 'China Optimized'],
          price: 'From $2.99 / mo',
          terms:
            'Includes weekly offsite backups; 7-day money-back guarantee; accepts Credit Card, PayPal, and AliPay',
        },
        review: {
          id: 'evoxt-jp-osaka-premium-vps',
          legacyAnchors: {},
          sections: [
            {
              id: 'sys',
              title: '系统信息',
              level: 2,
              line: 1,
              blocks: [
                {
                  type: 'table',
                  id: 'sys-t',
                  line: 2,
                  headings: ['实测平台'],
                  headers: ['项目', '结果'],
                  rows: [
                    [
                      '架构 / 处理器（系统可见）',
                      'x86_64 / AMD EPYC-Genoa Processor',
                    ],
                    ['分配的 vCPU / 进程可用', '1 / 1（配额无额外限制）'],
                  ],
                },
              ],
            },
            {
              id: 'disk',
              title: '磁盘性能测试',
              level: 2,
              line: 10,
              blocks: [
                {
                  type: 'table',
                  id: 'fio-t',
                  line: 11,
                  headings: ['fio 3.43'],
                  headers: [
                    '块大小',
                    '读取（KiB/s）',
                    '读取 IOPS',
                    '写入（KiB/s）',
                    '写入 IOPS',
                  ],
                  rows: [['4k', '47498', '11874', '47545', '11886']],
                },
              ],
            },
            {
              id: 'ipq',
              title: 'IP 质量检测',
              level: 2,
              line: 20,
              blocks: [
                {
                  type: 'table',
                  id: 'ipq-t',
                  line: 21,
                  headings: ['IPv4 基础属性与归属'],
                  headers: ['项目', '检测结果'],
                  rows: [
                    ['路由宣告 ASN', 'AS149440'],
                    ['RIR 网段登记标识（org）', 'Evoxt Sdn. Bhd.'],
                    ['原生 / 广播判定', '广播 IP（注册地 US，定位 JP）'],
                  ],
                },
              ],
            },
            {
              id: 'unlock',
              title: '服务解锁测试',
              level: 2,
              line: 30,
              blocks: [
                {
                  type: 'table',
                  id: 'unlock-t',
                  line: 31,
                  headings: ['IPv4', 'Multination'],
                  headers: ['服务', '状态', '区域', '解锁方式', '检测备注'],
                  rows: [
                    ['Netflix', '可用', 'JP', '原生', '—'],
                    ['Disney+', '可用', 'JP', '原生', '—'],
                  ],
                },
              ],
            },
          ],
        },
      },
    },
    {
      id: 'evoxt-my-kl-premium-vps',
      data: {
        kind: 'review',
        draft: false,
        pinned: true,
        reviewType: 'vps',
        title: 'Evoxt 马来西亚吉隆坡 Malaysia Premium VPS 测试记录',
        permalink:
          '/reviews/evoxt-马来西亚吉隆坡-malaysia-premium-vps-测试记录-20261203/',
        description: '吉隆坡实测',
        vendor: 'Evoxt',
        country: 'MY',
        location: '马来西亚吉隆坡',
        geo: { city: '吉隆坡', latitude: 3.139, longitude: 101.6869 },
        publishedAt: '2026-12-03',
        testedAt: '2026-12-03 18:39 CST',
        price: '$2.99 / 月起',
        coupon: 'AFF160-lowendaff',
        en: {
          permalink:
            '/en/reviews/evoxt-kuala-lumpur-malaysia-premium-vps-benchmark-review-20261203/',
          title: 'Evoxt Kuala Lumpur Malaysia Premium VPS Benchmark Review',
          description: 'KL benchmark',
          location: 'Kuala Lumpur, Malaysia',
          city: 'Kuala Lumpur',
          price: 'From $2.99 / mo',
        },
      },
    },
  ];

  const enHub = buildTopicHubs(samplePosts, 'en').vendorHubs[0];
  assert.ok(enHub);
  assert.equal(enHub.heading, 'Evoxt VPS Review & City Benchmarks');
  assert.match(
    enHub.seoTitle,
    /Evoxt VPS Review & Benchmarks: Osaka & Kuala Lumpur/,
  );
  assert.ok(
    enHub.description.length <= 160,
    `Expected concise EN meta description <= 160 chars, got ${enHub.description.length}`,
  );
  assert.equal(enHub.vendorSummary?.buying.coupon, 'AFF160-lowendaff');
  assert.match(enHub.vendorSummary?.buying.asnLabel ?? '', /AS149440/);
  assert.equal(
    enHub.vendorSummary?.rows[0]?.diskIopsLabel,
    '11.9k / 11.9k IOPS',
  );
  assert.equal(enHub.vendorSummary?.rows[0]?.netflix.label, 'JP');
});

test('Feature comparison hubs derive RIR-verified Native IP and China-route tables from post data', () => {
  const samplePosts = [
    {
      id: 'isp-native-ua',
      data: {
        kind: 'review',
        draft: false,
        reviewType: 'vps',
        title: 'Astra Cloud 乌克兰利沃夫 VPS 测试记录',
        permalink: '/reviews/astra-cloud-乌克兰利沃夫-vps-测试记录-20261214/',
        description: '利沃夫家宽实测',
        vendor: 'Astra Cloud',
        country: 'UA',
        location: '乌克兰利沃夫',
        geo: { city: '利沃夫', latitude: 49.8397, longitude: 24.0297 },
        tags: ['家宽', '原生IP'],
        publishedAt: '2026-12-14',
        testedAt: '2026-12-14 20:00 CST',
        price: '150 UAH / 月起',
        en: {
          permalink:
            '/en/reviews/astra-cloud-lviv-ukraine-vps-benchmark-review-20261214/',
          title: 'Astra Cloud Lviv, Ukraine VPS Benchmark Review',
          description: 'Lviv residential ISP benchmark',
          location: 'Lviv, Ukraine',
          city: 'Lviv',
          tags: ['Residential ISP', 'Native IP'],
          price: 'From 150 UAH / mo',
        },
        review: {
          sections: [
            {
              title: '系统信息',
              blocks: [
                {
                  type: 'table',
                  headers: ['项目', '结果'],
                  rows: [
                    ['架构 / 处理器', 'x86_64 · QEMU Virtual CPU'],
                    ['分配的 vCPU / 进程可用', '1 vCPU / 1'],
                  ],
                },
              ],
            },
            {
              title: 'IP 质量检测',
              blocks: [
                {
                  type: 'table',
                  headers: ['项目', '检测结果'],
                  rows: [
                    ['原生 / 广播判定', '原生 IP（UA）'],
                    ['路由宣告 ASN', 'AS49824'],
                    ['RIR 网段登记标识（org）', 'PC Astra-net'],
                    ['区域互联网注册机构（RIR）', 'RIPE'],
                    ['ASN 类型', '商业网络（Business）'],
                  ],
                },
                {
                  type: 'table',
                  headers: ['数据源', '评估结果'],
                  rows: [
                    ['Scamalytics', '0 / 100（低风险）'],
                    ['ProxyCheck', '0 / 100（低风险）'],
                  ],
                },
                {
                  type: 'table',
                  headers: ['风险维度', '核验源数', '标记情况'],
                  rows: [
                    ['代理（Proxy）', '2', '未命中'],
                    ['VPN', '2', '未命中'],
                    ['机房属性（Datacenter）', '1', '未命中'],
                  ],
                },
                {
                  type: 'table',
                  headers: ['邮件服务商', '连通状态'],
                  rows: [
                    ['Gmail', '可达（SMTP 220）'],
                    ['Outlook', '可达（SMTP 220）'],
                  ],
                },
              ],
            },
            {
              title: '路由追踪',
              blocks: [
                {
                  type: 'table',
                  headings: ['IPv4', '北京联通 169'],
                  headers: [
                    '跳数',
                    '应答地址（脱敏）',
                    'ASN',
                    '运营商',
                    '位置',
                    '最小 RTT（ms）',
                  ],
                  rows: [
                    [
                      '2',
                      '129.250.*.*',
                      'AS1299',
                      'Arelion',
                      'Frankfurt',
                      '24.5',
                    ],
                    [
                      '5',
                      '219.158.*.*',
                      'AS4837',
                      'China Unicom',
                      'Beijing',
                      '155.4',
                    ],
                  ],
                },
              ],
            },
          ],
        },
      },
    },
    {
      id: 'premium-jp',
      data: {
        kind: 'review',
        draft: false,
        reviewType: 'vps',
        title: 'GoMami 日本东京 JPN.Pulse VPS 测试记录',
        permalink: '/reviews/gomami-日本东京-jpn-pulse-vps-测试记录-20261201/',
        description: '东京精品网实测',
        vendor: 'GoMami',
        country: 'JP',
        location: '日本东京',
        geo: { city: '东京', latitude: 35.6762, longitude: 139.6503 },
        publishedAt: '2026-12-01',
        testedAt: '2026-12-01 12:00 CST',
        price: '$29.00 / 月起',
        en: {
          permalink:
            '/en/reviews/gomami-tokyo-jpn-pulse-vps-benchmark-review-20261201/',
          title: 'GoMami Tokyo JPN.Pulse VPS Benchmark Review',
          description: 'Tokyo CN2/9929/CMIN2 benchmark',
          location: 'Tokyo, Japan',
          city: 'Tokyo',
          price: 'From $29.00 / mo',
        },
        review: {
          sections: [
            {
              title: 'IP 质量检测',
              blocks: [
                {
                  type: 'table',
                  headers: ['项目', '检测结果'],
                  rows: [['原生 / 广播判定', '广播 IP（注册地 US，定位 JP）']],
                },
              ],
            },
            {
              title: '路由追踪',
              blocks: [
                {
                  type: 'table',
                  headings: ['中国境内目标', '上海电信 163'],
                  headers: [
                    '跳数',
                    '应答地址（脱敏）',
                    'ASN',
                    '运营商',
                    '位置',
                    '最小 RTT（ms）',
                  ],
                  rows: [
                    ['3', '59.43.*.*', 'AS4809', 'CN2 GIA', 'Tokyo', '2.1'],
                    ['7', '59.43.*.*', 'AS4809', 'CN2 GIA', 'Shanghai', '36.4'],
                  ],
                },
                {
                  type: 'table',
                  headings: ['中国境内目标', '广州电信 163'],
                  headers: [
                    '跳数',
                    '应答地址（脱敏）',
                    'ASN',
                    '运营商',
                    '位置',
                    '最小 RTT（ms）',
                  ],
                  rows: [
                    [
                      '7',
                      '59.43.*.*',
                      'AS4809',
                      'CN2 GIA',
                      'Guangzhou',
                      '36.4',
                    ],
                  ],
                },
                {
                  type: 'table',
                  headings: ['中国境内目标', '上海联通 169'],
                  headers: [
                    '跳数',
                    '应答地址（脱敏）',
                    'ASN',
                    '运营商',
                    '位置',
                    '最小 RTT（ms）',
                  ],
                  rows: [
                    ['3', '210.51.*.*', 'AS9929', 'CUII', 'Shanghai', '39.2'],
                  ],
                },
                {
                  type: 'table',
                  headings: ['中国境内目标', '广州联通 169'],
                  headers: [
                    '跳数',
                    '应答地址（脱敏）',
                    'ASN',
                    '运营商',
                    '位置',
                    '最小 RTT（ms）',
                  ],
                  rows: [
                    ['3', '210.51.*.*', 'AS9929', 'CUII', 'Guangzhou', '40.1'],
                  ],
                },
                {
                  type: 'table',
                  headings: ['中国境内目标', '上海移动 CMNET'],
                  headers: [
                    '跳数',
                    '应答地址（脱敏）',
                    'ASN',
                    '运营商',
                    '位置',
                    '最小 RTT（ms）',
                  ],
                  rows: [
                    [
                      '3',
                      '223.120.*.*',
                      'AS58807',
                      'CMIN2',
                      'Shanghai',
                      '41.8',
                    ],
                  ],
                },
                {
                  type: 'table',
                  headings: ['中国境内目标', '广州移动 CMNET'],
                  headers: [
                    '跳数',
                    '应答地址（脱敏）',
                    'ASN',
                    '运营商',
                    '位置',
                    '最小 RTT（ms）',
                  ],
                  rows: [
                    [
                      '3',
                      '223.120.*.*',
                      'AS58807',
                      'CMIN2',
                      'Guangzhou',
                      '42.2',
                    ],
                  ],
                },
              ],
            },
          ],
        },
      },
    },
  ];

  const nativeHub = buildNativeIpHub(samplePosts, 'en');
  assert.equal(nativeHub.path, '/en/native-ip-vps/');
  assert.equal(nativeHub.cleanNativeRows.length, 1);
  assert.equal(nativeHub.cleanNativeRows[0]?.vendor, 'Astra Cloud');
  assert.equal(nativeHub.cleanNativeRows[0]?.port25Label, 'Port 25: 2/2 open');
  assert.ok(!/residential/i.test(nativeHub.seoTitle));
  assert.ok(!/residential/i.test(nativeHub.description));
  assert.ok(nativeHub.description.length <= 160);

  const emptyResHub = buildResidentialIpHub(samplePosts, 'en');
  assert.equal(emptyResHub.rows.length, 0);

  const curatedPosts = [
    {
      ...samplePosts[0],
      data: { ...samplePosts[0].data, residentialIp: true },
    },
    samplePosts[1],
  ];
  const resHub = buildResidentialIpHub(curatedPosts, 'en');
  assert.equal(resHub.path, '/en/residential-ip-vps/');
  assert.equal(resHub.title, 'Residential IP VPS');
  assert.equal(resHub.rows.length, 1);
  assert.equal(resHub.rows[0]?.vendor, 'Astra Cloud');
  assert.ok(resHub.description.length <= 160);

  const cnHub = buildChinaRoutesHub(samplePosts, 'en');
  assert.equal(cnHub.path, '/en/premium-network-vps/');
  assert.equal(cnHub.title, 'Premium Network VPS');
  assert.equal(cnHub.totalCount, 1);
  assert.equal(cnHub.triCarrierRows.length, 1);
  assert.equal(cnHub.dualCarrierRows.length, 0);
  assert.equal(cnHub.singleCarrierRows.length, 0);
  assert.equal(cnHub.triCarrierRows[0]?.vendor, 'GoMami');
  assert.equal(cnHub.triCarrierRows[0]?.latencies[0]?.label, '36 ms');
  assert.ok(cnHub.description.length <= 160);

  const routeHeaders = [
    '跳数',
    '应答地址（脱敏）',
    'ASN',
    '运营商',
    '位置',
    '最小 RTT（ms）',
  ];
  const cn2UnannouncedHops = [
    ['3', '218.30.*.*', 'AS4134', '电信', 'Los Angeles', '0.8'],
    ['4', '59.43.*.*', '—', '中国电信', 'Shanghai', '128.4'],
    ['5', '59.43.*.*', '—', '中国电信/CN2', 'Shanghai', '129.6'],
  ];
  const routeTierPosts = [
    // 1. Tri-carrier unified CN2 GIA (all 3 ordinary networks ride 59.43.*.* with ASN '—')
    {
      id: 'dmit-lax-pro',
      data: {
        kind: 'review',
        draft: false,
        reviewType: 'vps',
        title: 'DMIT 美国洛杉矶 LAX.AS3.Pro VPS 测试记录',
        permalink:
          '/reviews/dmit-美国洛杉矶-lax-as3-pro-vps-测试记录-20261219/',
        description: 'DMIT LAX Pro',
        vendor: 'DMIT',
        country: 'US',
        location: '美国洛杉矶',
        geo: { city: '洛杉矶', latitude: 34.05, longitude: -118.24 },
        publishedAt: '2026-12-19',
        testedAt: '2026-12-19 21:05 CST',
        review: {
          sections: [
            {
              title: '路由追踪',
              blocks: [
                '上海电信 163',
                '广州电信 163',
                '上海联通 169',
                '广州联通 169',
                '上海移动 CMNET',
                '广州移动 CMNET',
              ].map((target) => ({
                type: 'table',
                headings: ['中国境内目标', target],
                headers: routeHeaders,
                rows: [
                  ...cn2UnannouncedHops,
                  ['8', '101.95.*.*', 'AS4812', 'Carrier', 'China', '136.0'],
                ],
              })),
            },
          ],
        },
      },
    },
    // 2. Single-carrier premium (only CU rides AS9929; CT rides 163, CM rides CMI)
    {
      id: 'single-cu-9929',
      data: {
        kind: 'review',
        draft: false,
        reviewType: 'vps',
        title: 'Test 单网 9929 VPS 测试记录',
        permalink: '/reviews/test-单网-9929-vps-测试记录-20261219/',
        description: 'Single carrier 9929',
        vendor: 'SingleVendor',
        country: 'JP',
        location: '日本东京',
        geo: { city: '东京', latitude: 35.68, longitude: 139.76 },
        publishedAt: '2026-12-19',
        testedAt: '2026-12-19 10:00 CST',
        review: {
          sections: [
            {
              title: '路由追踪',
              blocks: [
                {
                  type: 'table',
                  headings: ['中国境内目标', '上海电信 163'],
                  headers: routeHeaders,
                  rows: [
                    ['5', '202.97.*.*', 'AS4134', 'CT', 'Shanghai', '48.0'],
                  ],
                },
                {
                  type: 'table',
                  headings: ['中国境内目标', '广州电信 163'],
                  headers: routeHeaders,
                  rows: [
                    ['5', '202.97.*.*', 'AS4134', 'CT', 'Guangzhou', '62.0'],
                  ],
                },
                {
                  type: 'table',
                  headings: ['中国境内目标', '上海联通 169'],
                  headers: routeHeaders,
                  rows: [
                    ['4', '218.105.*.*', 'AS9929', 'CUII', 'Shanghai', '39.0'],
                  ],
                },
                {
                  type: 'table',
                  headings: ['中国境内目标', '广州联通 169'],
                  headers: routeHeaders,
                  rows: [
                    ['4', '218.105.*.*', 'AS9929', 'CUII', 'Guangzhou', '55.0'],
                  ],
                },
                {
                  type: 'table',
                  headings: ['中国境内目标', '上海移动 CMNET'],
                  headers: routeHeaders,
                  rows: [
                    ['5', '223.120.*.*', 'AS58453', 'CMI', 'Shanghai', '46.0'],
                  ],
                },
                {
                  type: 'table',
                  headings: ['中国境内目标', '广州移动 CMNET'],
                  headers: routeHeaders,
                  rows: [
                    ['5', '223.120.*.*', 'AS58453', 'CMI', 'Guangzhou', '52.0'],
                  ],
                },
              ],
            },
          ],
        },
      },
    },
    // 3. Ordinary direct 3-carrier VPS (even with dedicated 9929 target hitting AS9929, AS10099->AS4837 on 169) -> must NOT qualify!
    {
      id: 'ordinary-direct-only',
      data: {
        kind: 'review',
        draft: false,
        reviewType: 'vps',
        title: 'Ordinary 三网普通直连 VPS 测试记录',
        permalink: '/reviews/ordinary-三网普通直连-vps-测试记录-20261219/',
        description: 'Ordinary direct',
        vendor: 'OrdinaryVendor',
        country: 'SG',
        location: '新加坡',
        geo: { city: '新加坡', latitude: 1.35, longitude: 103.82 },
        publishedAt: '2026-12-19',
        testedAt: '2026-12-19 11:00 CST',
        review: {
          sections: [
            {
              title: '路由追踪',
              blocks: [
                {
                  type: 'table',
                  headings: ['中国境内目标', '上海电信 163'],
                  headers: routeHeaders,
                  rows: [
                    ['5', '202.97.*.*', 'AS4134', 'CT', 'Shanghai', '68.0'],
                  ],
                },
                {
                  type: 'table',
                  headings: ['中国境内目标', '上海联通 169'],
                  headers: routeHeaders,
                  rows: [
                    ['4', '162.219.*.*', 'AS10099', 'CUG', 'Singapore', '1.2'],
                    [
                      '6',
                      '219.158.*.*',
                      'AS4837',
                      'CU169',
                      'Guangzhou',
                      '45.0',
                    ],
                  ],
                },
                {
                  type: 'table',
                  headings: ['中国境内目标', '广州联通 169'],
                  headers: routeHeaders,
                  rows: [
                    ['4', '162.219.*.*', 'AS10099', 'CUG', 'Singapore', '1.1'],
                    [
                      '6',
                      '219.158.*.*',
                      'AS4837',
                      'CU169',
                      'Guangzhou',
                      '42.0',
                    ],
                  ],
                },
                {
                  type: 'table',
                  headings: ['中国境内目标', '上海联通 9929'],
                  headers: routeHeaders,
                  rows: [
                    ['6', '218.105.*.*', 'AS9929', 'CUII', 'Shanghai', '60.0'],
                  ],
                },
                {
                  type: 'table',
                  headings: ['中国境内目标', '上海移动 CMNET'],
                  headers: routeHeaders,
                  rows: [
                    ['5', '223.120.*.*', 'AS58453', 'CMI', 'Shanghai', '55.0'],
                  ],
                },
              ],
            },
          ],
        },
      },
    },
  ];

  const tieredHub = buildChinaRoutesHub(routeTierPosts, 'zh');
  assert.equal(tieredHub.totalCount, 2);
  assert.equal(tieredHub.triCarrierRows.length, 1);
  assert.equal(tieredHub.triCarrierRows[0]?.vendor, 'DMIT');
  assert.deepEqual(
    tieredHub.triCarrierRows[0]?.routes.map(
      (r) => `${r.carrier}:${r.routeLabel}:${r.tier}`,
    ),
    ['ct:CN2 GIA:premium', 'cu:CN2 GIA:premium', 'cm:CN2 GIA:premium'],
  );
  assert.equal(tieredHub.dualCarrierRows.length, 0);
  assert.equal(tieredHub.singleCarrierRows.length, 1);
  assert.equal(tieredHub.singleCarrierRows[0]?.vendor, 'SingleVendor');
  assert.deepEqual(
    tieredHub.singleCarrierRows[0]?.routes.map(
      (r) => `${r.carrier}:${r.routeLabel}:${r.tier}`,
    ),
    ['ct:163 直连:direct', 'cu:AS9929:premium', 'cm:CMI 直连:direct'],
  );

  // Masked cross-border hops ('*') must NOT auto-qualify unless triCarrierPremium: true is explicitly set.
  const maskedHopsBase = {
    id: 'masked-ams-vps',
    data: {
      kind: 'review',
      draft: false,
      reviewType: 'vps',
      title: 'SnapStack 荷兰阿姆斯特丹 Amsterdam Premium VPS 测试记录',
      permalink:
        '/reviews/snapstack-荷兰阿姆斯特丹-amsterdam-premium-vps-测试记录-20261129/',
      description: 'SnapStack AMS',
      vendor: 'SnapStack',
      country: 'NL',
      location: '荷兰阿姆斯特丹',
      geo: { city: '阿姆斯特丹', latitude: 52.3676, longitude: 4.9041 },
      publishedAt: '2026-11-29',
      testedAt: '2026-12-19 23:29 CST',
      price: '$6.50 / 月',
      review: {
        id: 'masked-ams-vps',
        legacyAnchors: {},
        sections: [
          {
            id: 'routes',
            title: '路由追踪',
            level: 2,
            line: 1,
            blocks: [
              {
                type: 'table',
                headings: ['中国境内目标', '上海电信 163'],
                headers: routeHeaders,
                rows: [
                  [
                    '1',
                    '185.212.*.*',
                    'AS41378',
                    'Kirino LLC',
                    'Amsterdam',
                    '0.1',
                  ],
                  [
                    '10',
                    '101.95.*.*',
                    'AS4812',
                    '中国电信',
                    'Shanghai',
                    '161.0',
                  ],
                ],
              },
              {
                type: 'table',
                headings: ['中国境内目标', '上海联通 169'],
                headers: routeHeaders,
                rows: [
                  [
                    '1',
                    '185.212.*.*',
                    'AS41378',
                    'Kirino LLC',
                    'Amsterdam',
                    '0.1',
                  ],
                  [
                    '13',
                    '220.196.*.*',
                    'AS138421',
                    '中国联通',
                    'Shanghai',
                    '150.0',
                  ],
                ],
              },
              {
                type: 'table',
                headings: ['中国境内目标', '上海移动 CMNET'],
                headers: routeHeaders,
                rows: [
                  [
                    '1',
                    '185.212.*.*',
                    'AS41378',
                    'Kirino LLC',
                    'Amsterdam',
                    '0.1',
                  ],
                  [
                    '10',
                    '111.24.*.*',
                    'AS9808',
                    '中国移动',
                    'Shanghai',
                    '143.8',
                  ],
                ],
              },
            ],
          },
        ],
      },
    },
  };
  assert.equal(buildChinaRoutesHub([maskedHopsBase], 'zh').totalCount, 0);

  const curatedMaskedPost = {
    ...maskedHopsBase,
    data: { ...maskedHopsBase.data, triCarrierPremium: true },
  };
  const curatedHubZh = buildChinaRoutesHub([curatedMaskedPost], 'zh');
  assert.equal(curatedHubZh.totalCount, 1);
  assert.equal(curatedHubZh.triCarrierRows.length, 1);
  assert.deepEqual(
    curatedHubZh.triCarrierRows[0]?.routes.map(
      (r) => `${r.carrier}:${r.routeLabel}:${r.tier}`,
    ),
    ['ct:精品回程:premium', 'cu:精品回程:premium', 'cm:精品回程:premium'],
  );
  const curatedHubEn = buildChinaRoutesHub([curatedMaskedPost], 'en');
  assert.deepEqual(
    curatedHubEn.triCarrierRows[0]?.routes.map(
      (r) => `${r.carrier}:${r.routeLabel}:${r.tier}`,
    ),
    ['ct:Premium:premium', 'cu:Premium:premium', 'cm:Premium:premium'],
  );
});

test('Methodology overview and VPS archive cross-provider comparison table derive live metrics cleanly', () => {
  const samplePosts = [
    {
      id: 'evoxt-osaka-vps',
      data: {
        kind: 'review',
        draft: false,
        benchVersion: '0.1.8',
        reviewType: 'vps',
        title: 'Evoxt 日本大阪 Premium VPS 测试记录',
        permalink: '/reviews/evoxt-日本大阪-premium-vps-测试记录-20261216/',
        description: '大阪实测',
        vendor: 'Evoxt',
        country: 'JP',
        location: '日本大阪',
        geo: { city: '大阪', latitude: 34.6937, longitude: 135.5023 },
        publishedAt: '2026-12-16',
        testedAt: '2026-12-16 22:21 CST',
        price: '$2.99 / 月起',
        en: {
          permalink:
            '/en/reviews/evoxt-osaka-japan-premium-vps-benchmark-review-20261216/',
          title: 'Evoxt Osaka Japan Premium VPS Benchmark Review',
          description: 'Osaka benchmark',
          location: 'Osaka, Japan',
          city: 'Osaka',
          price: 'From $2.99 / mo',
        },
        review: {
          sections: [
            {
              title: '系统信息',
              blocks: [
                {
                  type: 'table',
                  headers: ['项目', '结果'],
                  rows: [
                    [
                      '架构 / 处理器（系统可见）',
                      'x86_64 / AMD EPYC-Genoa Processor',
                    ],
                    ['分配的 vCPU / 进程可用', '1 / 1'],
                  ],
                },
                {
                  type: 'code',
                  language: 'vm-cpu-telemetry',
                  text: JSON.stringify({
                    st_pct: { avg: 0.42, p95: 1.5, max: 3.18 },
                    si_pct: { avg: 0.8, p95: 2.1, max: 5.2 },
                  }),
                },
              ],
            },
            {
              title: 'CPU 性能测试',
              blocks: [
                {
                  type: 'table',
                  headings: ['sysbench 1.0.20'],
                  headers: ['线程', '每秒事件数'],
                  rows: [['1', '3727.48']],
                },
              ],
            },
            {
              title: '磁盘性能测试',
              blocks: [
                {
                  type: 'table',
                  headings: ['fio 3.43'],
                  headers: [
                    '块大小',
                    '读取（KiB/s）',
                    '读取 IOPS',
                    '写入（KiB/s）',
                    '写入 IOPS',
                  ],
                  rows: [['4k', '47498', '11874', '47545', '11886']],
                },
              ],
            },
            {
              title: 'IP 质量检测',
              blocks: [
                {
                  type: 'table',
                  headers: ['项目', '检测结果'],
                  rows: [['原生 / 广播判定', '广播 IP（注册地 US，定位 JP）']],
                },
              ],
            },
          ],
        },
      },
    },
    {
      id: 'astra-lviv-vps',
      data: {
        kind: 'review',
        draft: false,
        benchVersion: '0.1.7',
        reviewType: 'vps',
        residentialIp: true,
        title: 'Astra Cloud 乌克兰利沃夫 VPS 测试记录',
        permalink: '/reviews/astra-cloud-乌克兰利沃夫-vps-测试记录-20261214/',
        description: '利沃夫家宽实测',
        vendor: 'Astra Cloud',
        country: 'UA',
        location: '乌克兰利沃夫',
        geo: { city: '利沃夫', latitude: 49.8397, longitude: 24.0297 },
        publishedAt: '2026-12-14',
        testedAt: '2026-12-14 20:00 CST',
        price: '150 UAH / 月起',
        en: {
          permalink:
            '/en/reviews/astra-cloud-lviv-ukraine-vps-benchmark-review-20261214/',
          title: 'Astra Cloud Lviv, Ukraine VPS Benchmark Review',
          description: 'Lviv residential ISP benchmark',
          location: 'Lviv, Ukraine',
          city: 'Lviv',
          price: 'From 150 UAH / mo',
        },
        review: {
          sections: [
            {
              title: 'CPU 性能测试',
              blocks: [
                {
                  type: 'table',
                  headings: ['sysbench 1.0.20'],
                  headers: ['线程', '每秒事件数'],
                  rows: [
                    ['1', '809.22'],
                    ['2', '1613.37'],
                  ],
                },
              ],
            },
            {
              title: 'IP 质量检测',
              blocks: [
                {
                  type: 'table',
                  headers: ['项目', '检测结果'],
                  rows: [['原生 / 广播判定', '原生 IP（UA）']],
                },
              ],
            },
          ],
        },
      },
    },
  ];

  const methodEn = buildMethodologyOverview(samplePosts, 'en');
  assert.equal(methodEn.path, '/en/methodology/');
  assert.equal(methodEn.latestBenchVersion, 'v0.1.8');
  assert.equal(methodEn.vpsCount, 2);
  assert.equal(methodEn.dedicatedCount, 0);
  assert.equal(methodEn.residentialIpCount, 1);
  assert.equal(methodEn.nativeIpCount, 1);
  assert.ok(methodEn.description.length <= 160);

  const methodZh = buildMethodologyOverview(samplePosts, 'zh');
  assert.equal(methodZh.path, '/methodology/');
  assert.ok(methodZh.description.length <= 160);

  const vpsHubEn = buildTopicHubs(samplePosts, 'en').typeHubs.find(
    (h) => h.key === 'vps',
  );
  assert.ok(vpsHubEn?.typeSummary);
  assert.ok(vpsHubEn.description.length <= 160);
  assert.ok(!/Geekbench/i.test(vpsHubEn.description));
  assert.equal(vpsHubEn.typeSummary.lowestUsdMonthly, '$2.99/mo');
  assert.equal(vpsHubEn.typeSummary.residentialIpCount, 1);
  assert.equal(vpsHubEn.typeSummary.nativeIpv4Count, 1);
  assert.equal(
    vpsHubEn.typeSummary.rows[0]?.sysbenchLabel,
    'sysbench 3,727 ev/s',
  );
  assert.equal(vpsHubEn.typeSummary.rows[0]?.stealLabel, '%st 0.4% / 3.2%');
  assert.equal(vpsHubEn.typeSummary.rows[0]?.vendorHref, '/en/vendors/evoxt/');
  assert.equal(
    vpsHubEn.typeSummary.rows[1]?.sysbenchLabel,
    'sysbench 809 / 1,613 (2T)',
  );
  assert.equal(vpsHubEn.typeSummary.rows[1]?.ipKindLabel, 'Residential ISP');

  const multiCountryPosts = [
    samplePosts[0],
    {
      ...samplePosts[0],
      id: 'nnc-tokyo-vps',
      data: {
        ...samplePosts[0].data,
        vendor: 'NNC',
        country: 'JP',
        reviewType: 'dedicated',
        geo: { city: '东京', latitude: 35.6762, longitude: 139.6503 },
        en: {
          ...samplePosts[0].data.en,
          city: 'Tokyo',
          location: 'Tokyo, Japan',
        },
      },
    },
  ];
  const jpHubEn = buildTopicHubs(multiCountryPosts, 'en').countryHubs.find(
    (h) => h.key === 'JP',
  );
  assert.ok(jpHubEn?.typeSummary);
  assert.equal(jpHubEn.countryName, 'Japan');
  assert.equal(jpHubEn.typeSummary.rows.length, 2);
  assert.equal(jpHubEn.typeSummary.cityCount, 2);
  assert.equal(jpHubEn.typeSummary.providerCount, 2);
  assert.equal(jpHubEn.typeSummary.hasMixedReviewTypes, true);
  assert.ok(jpHubEn.description.length <= 160);
  const jpHubZh = buildTopicHubs(multiCountryPosts, 'zh').countryHubs.find(
    (h) => h.key === 'JP',
  );
  assert.equal(
    jpHubZh?.seoTitle,
    '日本 VPS 与服务器测评汇总（2 款东京与大阪实测：三网精品 / 软银直连 / 日区解锁） · LowEndAFF',
  );

  // Chinese community vendor aliases (狗妈 / 大妈) apply strictly to zh hubs and zh title search, never leaking to en.
  assert.deepEqual(vendorZhAliases('Gomami', 'zh'), ['狗妈']);
  assert.deepEqual(vendorZhAliases(' dmit ', 'zh'), ['大妈']);
  assert.deepEqual(vendorZhAliases('Gomami', 'en'), []);
  assert.deepEqual(vendorZhAliases('DMIT', 'en'), []);

  const aliasPosts = [
    {
      ...samplePosts[0],
      id: 'gomami-hk-vps',
      data: {
        ...samplePosts[0].data,
        vendor: 'Gomami',
        country: 'HK',
        location: '中国香港',
        geo: { city: '香港', latitude: 22.3193, longitude: 114.1694 },
        en: {
          ...samplePosts[0].data.en,
          city: 'Hong Kong',
          location: 'Hong Kong',
        },
      },
    },
    {
      ...samplePosts[0],
      id: 'dmit-tyo-vps',
      data: {
        ...samplePosts[0].data,
        vendor: 'DMIT',
        country: 'JP',
        location: '日本东京',
        geo: { city: '东京', latitude: 35.6762, longitude: 139.6503 },
        en: {
          ...samplePosts[0].data.en,
          city: 'Tokyo',
          location: 'Tokyo, Japan',
        },
        review: {
          sections: [
            {
              title: 'IP 质量检测',
              blocks: [
                {
                  type: 'table',
                  headings: ['IPv4 基础属性与归属'],
                  headers: ['项目', '检测结果'],
                  rows: [['路由宣告 ASN', 'AS54574']],
                },
              ],
            },
          ],
        },
      },
    },
  ];
  const aliasHubsZh = buildTopicHubs(aliasPosts, 'zh').vendorHubs;
  const aliasHubsEn = buildTopicHubs(aliasPosts, 'en').vendorHubs;
  const gomamiZh = aliasHubsZh.find((h) => h.slug === 'gomami');
  const dmitZh = aliasHubsZh.find((h) => h.slug === 'dmit');
  const gomamiEn = aliasHubsEn.find((h) => h.slug === 'gomami');
  const dmitEn = aliasHubsEn.find((h) => h.slug === 'dmit');
  assert.match(gomamiZh?.seoTitle ?? '', /^Gomami（狗妈）怎么样？/);
  assert.match(gomamiZh?.heading ?? '', /^Gomami（狗妈）VPS /);
  assert.match(gomamiZh?.description ?? '', /Gomami（狗妈）香港 VPS /);
  assert.match(dmitZh?.seoTitle ?? '', /^DMIT（大妈）怎么样？/);
  assert.match(dmitZh?.description ?? '', /DMIT（大妈 · AS54574）东京 VPS /);
  assert(!JSON.stringify(gomamiEn).includes('狗妈'));
  assert(!JSON.stringify(dmitEn).includes('大妈'));

  const searchItemsWithAliases = [
    {
      title: 'Gomami 日本东京 JPN.Pulse VPS 测试记录',
      href: '/reviews/gomami-tyo-20261130/',
      external: false,
      country: 'JP',
      flag: '/flags/jp.svg',
      typeLabel: 'VPS',
      date: '2026-11-30',
      keywords: vendorZhAliases('Gomami', 'zh'),
    },
    {
      title: 'Gomami 香港 HKG.Turin VPS 测试记录',
      href: '/reviews/gomami-hkg-20261125/',
      external: false,
      country: 'HK',
      flag: '/flags/hk.svg',
      typeLabel: 'VPS',
      date: '2026-11-25',
      keywords: vendorZhAliases('Gomami', 'zh'),
    },
  ];
  assert.deepEqual(
    searchTitleItems(searchItemsWithAliases, '狗妈').map((i) => i.href),
    ['/reviews/gomami-tyo-20261130/', '/reviews/gomami-hkg-20261125/'],
  );
  assert.deepEqual(
    searchTitleItems(searchItemsWithAliases, '狗妈 东京').map((i) => i.href),
    ['/reviews/gomami-tyo-20261130/'],
  );
  assert.deepEqual(
    searchTitleItems(searchItemsWithAliases, '🇭🇰狗妈').map((i) => i.href),
    ['/reviews/gomami-hkg-20261125/'],
  );
});

test('Storage VPS, Port 25 Open VPS, strict BGP Session VPS, and VPS Topics directory derive accurately', () => {
  assert.deepEqual(
    getFeatureHubLinks('zh').map((l) => l.key),
    [
      'residential-ip',
      'native-ip',
      'premium-network',
      'storage-vps',
      'port-25-vps',
      'bgp-vps',
      'leased-line-vps',
    ],
  );
  assert.deepEqual(
    getFeatureHubLinks('en').map((l) => l.href),
    [
      '/en/residential-ip-vps/',
      '/en/native-ip-vps/',
      '/en/premium-network-vps/',
      '/en/storage-vps/',
      '/en/port-25-vps/',
      '/en/bgp-vps/',
      '/en/leased-line-vps/',
    ],
  );

  const eightProviders = [
    'Gmail',
    'Outlook',
    'Yahoo',
    'iCloud',
    'Proton Mail',
    'Fastmail',
    'QQ Mail',
    '163 Mail',
  ];

  const servaricaPost = {
    id: 'servarica-montreal-xen',
    data: {
      kind: 'review',
      draft: false,
      storageVps: true,
      reviewType: 'vps',
      title: 'ServaRica 加拿大蒙特利尔 Xen VPS 测试记录',
      permalink: '/reviews/servarica-montreal-20261129/',
      description: '大盘鸡实测',
      vendor: 'ServaRica',
      country: 'CA',
      location: '加拿大蒙特利尔',
      geo: { city: '蒙特利尔', latitude: 45.5, longitude: -73.56 },
      publishedAt: '2026-11-29',
      testedAt: '2026-11-29 23:13 CST',
      tags: ['蒙特利尔', 'Xen', '大盘鸡'],
      price: '$5.00 / 月起',
      en: {
        permalink: '/en/reviews/servarica-montreal-20261129/',
        title: 'ServaRica Montreal Xen Storage VPS Benchmark',
        description: 'Storage VPS review',
        location: 'Montreal, Canada',
        city: 'Montreal',
        tags: ['Montreal', 'Xen', 'Storage VPS'],
        price: 'From $5.00 / mo',
      },
      review: {
        sections: [
          {
            title: '买',
            blocks: [
              {
                type: 'table',
                headers: ['套餐', 'CPU', '内存', '硬盘', '流量', '价格'],
                rows: [
                  [
                    'Pegasus 2S1C',
                    '2C',
                    '2GB',
                    '40G NVMe + 2TB',
                    '12TB @ 10Gbps 或 不限流量',
                    '$8.50/月',
                  ],
                  [
                    'Shrimp 1S2C',
                    '4C',
                    '4GB',
                    '20G + 1TB (+3G/天)',
                    '18TB @ 10Gbps',
                    '$15.50/月',
                  ],
                ],
              },
            ],
          },
          {
            title: '磁盘性能测试',
            blocks: [
              {
                type: 'table',
                headers: [
                  '设备',
                  '型号',
                  '接口',
                  '容量（GB）',
                  '文件系统与可用空间',
                ],
                rows: [
                  ['xvda', 'Xen', 'blkfront', '10.74', 'ext4（挂载 /）'],
                  ['xvdb', 'Xen', 'blkfront', '1099.51', '—'],
                ],
              },
              {
                type: 'table',
                headers: [
                  '块大小',
                  '读取（KiB/s）',
                  '读取 IOPS',
                  '写入（KiB/s）',
                  '写入 IOPS',
                ],
                rows: [
                  ['4k', '45324', '11331', '45420', '11355'],
                  ['1m', '160847', '157', '171559', '167'],
                ],
              },
            ],
          },
          {
            title: 'IP 质量检测',
            blocks: [
              {
                type: 'table',
                headers: ['项目', '检测结果'],
                rows: [
                  ['区域互联网注册机构（RIR）', 'ARIN'],
                  ['路由宣告 ASN', 'AS26832'],
                  ['原生 / 广播判定', '原生 IP（CA）'],
                ],
              },
              {
                type: 'table',
                headers: ['数据源', '评估结果'],
                rows: [
                  ['Scamalytics', '0 / 100（低风险）'],
                  ['ProxyCheck', '0 / 100（低风险）'],
                ],
              },
              {
                type: 'paragraph',
                html: 'DNSBL 黑名单共查询 19 家：命中 0 家（无命中），另有 5 家拒绝查询。',
              },
              {
                type: 'table',
                headers: ['邮件服务商', '连通状态'],
                rows: eightProviders.map((p) => [p, '可达（SMTP 220）']),
              },
            ],
          },
        ],
      },
    },
  };

  const largeNvmeFlaggedPost = {
    id: 'gomami-hk-turin',
    data: {
      kind: 'review',
      draft: false,
      reviewType: 'vps',
      title: 'Gomami 香港 HKG.Turin VPS 测试记录',
      permalink: '/reviews/gomami-hkg-20261125/',
      description: '香港大空间 NVMe',
      vendor: 'GoMami',
      country: 'HK',
      location: '中国香港',
      geo: { city: '香港', latitude: 22.31, longitude: 114.16 },
      publishedAt: '2026-11-25',
      testedAt: '2026-11-25 20:00 CST',
      tags: ['EPYC'],
      price: '$29.00 / 月起',
      en: {
        permalink: '/en/reviews/gomami-hkg-20261125/',
        title: 'GoMami Hong Kong Turin VPS Benchmark',
        description: 'Hong Kong NVMe benchmark',
        location: 'Hong Kong',
        city: 'Hong Kong',
        price: 'From $29.00 / mo',
      },
      review: {
        sections: [
          {
            title: '买',
            blocks: [
              {
                type: 'table',
                headers: ['套餐', '硬盘', '流量'],
                rows: [['Turin-1', '100GB NVMe', '1000GB @ 2Gbps']],
              },
            ],
          },
          {
            title: '磁盘性能测试',
            blocks: [
              {
                type: 'table',
                headers: ['设备', '容量（GB）', '文件系统与可用空间'],
                rows: [['sda', '107.37', 'ext4（挂载 /）']],
              },
              {
                type: 'table',
                headers: [
                  '块大小',
                  '读取（KiB/s）',
                  '读取 IOPS',
                  '写入（KiB/s）',
                  '写入 IOPS',
                ],
                rows: [
                  ['4k', '465416', '116354', '466648', '116662'],
                  ['1m', '4364662', '4262', '4655346', '4546'],
                ],
              },
            ],
          },
          {
            title: 'IP 质量检测',
            blocks: [
              {
                type: 'table',
                headers: ['项目', '检测结果'],
                rows: [
                  ['区域互联网注册机构（RIR）', 'APNIC'],
                  ['路由宣告 ASN', 'AS151676'],
                  ['原生 / 广播判定', '原生 IP（HK）'],
                ],
              },
              {
                type: 'paragraph',
                html: 'DNSBL 黑名单共查询 22 家：命中 1 家（SPFBL），另有 2 家拒绝查询。',
              },
              {
                type: 'table',
                headers: ['邮件服务商', '连通状态'],
                rows: eightProviders.map((p) =>
                  p === '163 Mail' ? [p, '连接超时'] : [p, '可达（SMTP 220）'],
                ),
              },
            ],
          },
        ],
      },
    },
  };

  const smallBlockedPost = {
    id: 'evoxt-kl-small',
    data: {
      kind: 'review',
      draft: false,
      reviewType: 'vps',
      title: 'Evoxt 马来西亚 VPS 测试记录',
      permalink: '/reviews/evoxt-kl-20261201/',
      description: '小盘封 25 端口',
      vendor: 'Evoxt',
      country: 'MY',
      location: '马来西亚吉隆坡',
      geo: { city: '吉隆坡', latitude: 3.13, longitude: 101.68 },
      publishedAt: '2026-12-01',
      testedAt: '2026-12-01 10:00 CST',
      tags: ['EPYC'],
      price: '$2.99 / 月起',
      en: {
        permalink: '/en/reviews/evoxt-kl-20261201/',
        title: 'Evoxt Kuala Lumpur VPS Benchmark',
        description: 'KL benchmark',
        location: 'Kuala Lumpur, Malaysia',
        city: 'Kuala Lumpur',
        price: 'From $2.99 / mo',
      },
      review: {
        sections: [
          {
            title: '买',
            blocks: [
              {
                type: 'table',
                headers: ['套餐', '硬盘', '流量'],
                rows: [['VM-0.5', '5GB', '250GB @ 1Gbps']],
              },
            ],
          },
          {
            title: '磁盘性能测试',
            blocks: [
              {
                type: 'table',
                headers: ['设备', '容量（GB）', '文件系统与可用空间'],
                rows: [['vda', '5.37', 'ext4']],
              },
            ],
          },
          {
            title: 'IP 质量检测',
            blocks: [
              {
                type: 'table',
                headers: ['项目', '检测结果'],
                rows: [['原生 / 广播判定', '原生 IP（MY）']],
              },
              {
                type: 'table',
                headers: ['邮件服务商', '连通状态'],
                rows: eightProviders.map((p) => [p, '连接拒绝']),
              },
            ],
          },
        ],
      },
    },
  };

  const posts = [servaricaPost, largeNvmeFlaggedPost, smallBlockedPost];
  assert.equal(postQualifiesForStorageVpsHub(servaricaPost), true);
  assert.equal(
    postQualifiesForStorageVpsHub({
      ...servaricaPost,
      data: { ...servaricaPost.data, storageVps: undefined },
    }),
    false,
  );
  assert.equal(postQualifiesForStorageVpsHub(largeNvmeFlaggedPost), false);
  assert.equal(postQualifiesForStorageVpsHub(smallBlockedPost), false);

  assert.equal(postQualifiesForPort25VpsHub(servaricaPost), true);
  assert.equal(postQualifiesForPort25VpsHub(largeNvmeFlaggedPost), true);
  assert.equal(postQualifiesForPort25VpsHub(smallBlockedPost), false);

  const storageEn = buildStorageVpsHub(posts, 'en');
  assert.equal(storageEn.path, '/en/storage-vps/');
  assert.equal(storageEn.rows.length, 1);
  assert.equal(storageEn.rows[0]?.vendor, 'ServaRica');
  assert.equal(
    storageEn.rows[0]?.measuredDiskLabel,
    'Measured 10.7 GB + 1.1 TB',
  );
  assert.equal(storageEn.rows[0]?.archBadgeLabel, 'Dual-Disk · Auto-Expanding');
  assert.equal(storageEn.rows[0]?.isUnmetered, true);
  assert.ok(storageEn.description.length <= 160);

  const storageZh = buildStorageVpsHub(posts, 'zh');
  assert.equal(storageZh.path, '/storage-vps/');
  assert.equal(storageZh.rows.length, 1);
  assert.equal(storageZh.rows[0]?.vendor, 'ServaRica');
  assert.match(storageZh.seoTitle, /^存储型与大盘鸡 VPS 实测对比/);

  const port25En = buildPort25VpsHub(posts, 'en');
  assert.equal(port25En.path, '/en/port-25-vps/');
  assert.equal(port25En.cleanFullRows.length, 1);
  assert.equal(port25En.cleanFullRows[0]?.vendor, 'ServaRica');
  assert.equal(port25En.cleanFullRows[0]?.dnsblLabel, 'DNSBL 0/19 Clean');
  assert.equal(port25En.caveatOpenRows.length, 1);
  assert.equal(port25En.caveatOpenRows[0]?.vendor, 'GoMami');
  assert.equal(port25En.caveatOpenRows[0]?.v4Port25Label, 'IPv4 7/8 Partial');
  assert.equal(port25En.caveatOpenRows[0]?.v4BlockedNote, 'Blocked: 163 Mail');
  assert.equal(port25En.caveatOpenRows[0]?.dnsblLabel, 'DNSBL 1/22 (SPFBL)');
  assert.equal(port25En.blockedNodes.length, 1);
  assert.equal(port25En.blockedNodes[0]?.vendor, 'Evoxt');
  assert.ok(port25En.description.length <= 160);

  const port25Zh = buildPort25VpsHub(posts, 'zh');
  assert.equal(port25Zh.path, '/port-25-vps/');
  assert.match(port25Zh.seoTitle, /^开放 25 端口与邮局 VPS 实测对比/);

  const methodOverview = buildMethodologyOverview(posts, 'en');
  assert.equal(methodOverview.storageVpsCount, 1);
  assert.equal(methodOverview.port25OpenCount, 2);
  assert.equal(methodOverview.bgpVpsCount, 0);

  // Strict BGP Session curation: tag 'BGP Session' alone MUST NOT qualify without explicit bgpSession: true.
  const taggedWithoutOptIn = {
    ...smallBlockedPost,
    id: 'unverified-bgp-tag-only',
    data: {
      ...smallBlockedPost.data,
      tags: ['BGP', 'BGP Session'],
    },
  };
  const verifiedLazcoPost = {
    ...smallBlockedPost,
    id: 'lazco-taichung-bgp',
    data: {
      ...smallBlockedPost.data,
      bgpSession: true,
      vendor: 'Lazco',
      country: 'TW',
      location: '台湾台中',
      geo: { city: '台中', latitude: 24.1477, longitude: 120.6736 },
      terms:
        '购买台湾节点须完成等级 1 KYC；支持 BGP Session 并提供 RIPE/TWNIC LIR 服务',
      en: {
        ...smallBlockedPost.data.en,
        city: 'Taichung',
        location: 'Taichung, Taiwan',
        terms:
          'Taiwan nodes require Level 1 KYC; supports BGP Session and RIPE/TWNIC LIR services',
      },
      review: {
        sections: [
          ...smallBlockedPost.data.review.sections,
          {
            title: '网络信息',
            blocks: [
              {
                type: 'table',
                headings: ['IPv4 BGP 路径观测'],
                headers: [
                  '宣告前缀',
                  '起源 ASN',
                  'RPKI',
                  '不同路径数',
                  '观测对等体数',
                  '观测到的直接上游',
                ],
                rows: [
                  [
                    '151.158.*.*/24',
                    'AS131630（Lazco）',
                    'valid',
                    '267',
                    '357',
                    'AS32595 Liberally Network（247 个对等体）、AS134823 Sky Digital（45 个对等体）、AS6939 Hurricane（32 个对等体）',
                  ],
                ],
              },
              {
                type: 'table',
                headings: ['IPv6 BGP 路径观测'],
                headers: [
                  '宣告前缀',
                  '起源 ASN',
                  'RPKI',
                  '不同路径数',
                  '观测对等体数',
                  '观测到的直接上游',
                ],
                rows: [
                  [
                    '2402:4f20:*/48',
                    'AS131630（Lazco）',
                    'valid',
                    '250',
                    '363',
                    'AS6939 Hurricane（281 个对等体）',
                  ],
                ],
              },
            ],
          },
        ],
      },
    },
  };

  const verifiedRackGeniusPost = {
    ...smallBlockedPost,
    id: 'rackgenius-detroit-bgp',
    data: {
      ...smallBlockedPost.data,
      bgpSession: true,
      vendor: 'RackGenius',
      country: 'US',
      location: '美国底特律',
      geo: { city: '底特律', latitude: 42.3314, longitude: -83.0458 },
      terms: '支持加 $25 一次性开通 AS32002 BGP Session',
      en: {
        ...smallBlockedPost.data.en,
        city: 'Detroit',
        location: 'Detroit, Michigan, US',
        terms: 'optional $25 one-time AS32002 BGP session',
      },
    },
  };

  assert.equal(postQualifiesForBgpVpsHub(taggedWithoutOptIn), false);
  assert.equal(postQualifiesForBgpVpsHub(verifiedLazcoPost), true);
  assert.equal(postQualifiesForBgpVpsHub(verifiedRackGeniusPost), true);

  const bgpEn = buildBgpVpsHub(
    [taggedWithoutOptIn, verifiedLazcoPost, verifiedRackGeniusPost],
    'en',
  );
  assert.equal(bgpEn.path, '/en/bgp-vps/');
  assert.equal(bgpEn.rows.length, 2);
  assert.equal(bgpEn.rows[0]?.vendor, 'Lazco');
  assert.equal(bgpEn.rows[0]?.hostAsnLabel, 'AS131630 (Lazco)');
  assert.equal(bgpEn.rows[0]?.rpkiLabel, 'RPKI Valid');
  assert.equal(bgpEn.rows[0]?.prefixStackLabel, 'Dual-Stack (v4 /24 · v6 /48)');
  assert.equal(
    bgpEn.rows[0]?.upstreamsLabel,
    'AS32595 Liberally Network · AS134823 Sky Digital · AS6939 Hurricane',
  );
  assert.equal(
    bgpEn.rows[0]?.onboardingNote,
    'LIR service available · Level 1 KYC required',
  );
  assert.equal(bgpEn.rows[1]?.vendor, 'RackGenius');
  assert.equal(bgpEn.rows[1]?.onboardingNote, '$25 one-time BGP add-on');
  assert.ok(bgpEn.description.length <= 160);

  const bgpZh = buildBgpVpsHub(
    [verifiedLazcoPost, verifiedRackGeniusPost],
    'zh',
  );
  assert.equal(bgpZh.title, 'BGP Session VPS 实测对比');
  assert.equal(bgpZh.rows[1]?.onboardingNote, '$25 一次性附加开通');
  assert(!JSON.stringify(bgpZh).includes('播段'));

  const topicsDirZh = buildVpsTopicsDirectory(
    [...posts, verifiedLazcoPost],
    'zh',
  );
  assert(!JSON.stringify(topicsDirZh).includes('播段'));

  const topicsDirEn = buildVpsTopicsDirectory(
    [...posts, taggedWithoutOptIn, verifiedLazcoPost],
    'en',
  );
  assert.equal(topicsDirEn.path, '/en/topics/');
  assert.equal(topicsDirEn.cards.length, 7);
  assert.deepEqual(
    topicsDirEn.cards.map((c) => c.key),
    [
      'residential-ip',
      'native-ip',
      'premium-network',
      'storage-vps',
      'port-25-vps',
      'bgp-vps',
      'leased-line-vps',
    ],
  );
  assert.ok(topicsDirEn.description.length <= 160);

  // Strict Leased-Line VPS curation: tag 'IEPL' alone MUST NOT qualify without explicit leasedLine object.
  const ieplTaggedOnlyPost = {
    ...smallBlockedPost,
    id: 'unverified-iepl-tag-only',
    data: {
      ...smallBlockedPost.data,
      tags: ['IEPL', '专线'],
    },
  };
  const directIeplPost = {
    ...smallBlockedPost,
    id: 'mkcloud-gz-hk-iepl',
    data: {
      ...smallBlockedPost.data,
      vendor: 'Mkcloud',
      country: 'HK',
      location: '广港 IEPL · 香港出口',
      geo: { city: '香港', latitude: 22.27832, longitude: 114.17469 },
      leasedLine: {
        kind: 'iepl',
        access: 'direct',
        entryCity: '广州',
        exitCity: '香港',
        internalRttMs: 2.1,
        frontProviders: [],
        accessNote: '需绑定单省白名单',
        ipDelivery: '双端独享 IPv4',
        kycRequired: true,
        exitOutboundOnly: true,
      },
      en: {
        ...smallBlockedPost.data.en,
        city: 'Hong Kong',
        location: 'Guangzhou → Hong Kong IEPL (Hong Kong Exit)',
        leasedLine: {
          accessNote: 'Single-province mainland whitelist',
          ipDelivery: 'Dedicated entry + exit IPv4',
        },
      },
    },
  };
  const cloudFrontIxPost = {
    ...smallBlockedPost,
    id: 'mkcloud-sh-tyo-ix',
    data: {
      ...smallBlockedPost.data,
      vendor: 'Mkcloud',
      country: 'JP',
      location: '沪日 IX · 东京出口',
      geo: { city: '东京', latitude: 35.6895, longitude: 139.6917 },
      leasedLine: {
        kind: 'ix',
        access: 'cloud-front',
        entryCity: '上海',
        exitCity: '东京',
        internalRttMs: 26.4,
        frontProviders: ['阿里云', '腾讯云', '华为云'],
        accessNote: '仅限云厂国内 BGP 连入',
        kycRequired: true,
        exitOutboundOnly: true,
      },
      en: {
        ...smallBlockedPost.data.en,
        city: 'Tokyo',
        location: 'Shanghai → Tokyo IX (Tokyo Exit)',
      },
    },
  };

  assert.equal(postQualifiesForLeasedLineHub(ieplTaggedOnlyPost), false);
  assert.equal(postQualifiesForLeasedLineHub(directIeplPost), true);
  assert.equal(postQualifiesForLeasedLineHub(cloudFrontIxPost), true);
  // Leased-line posts without public China return routes must NOT leak into /premium-network-vps/
  assert.equal(postQualifiesForChinaRoutesHub(directIeplPost), false);
  assert.equal(postQualifiesForChinaRoutesHub(cloudFrontIxPost), false);

  const llZh = buildLeasedLineVpsHub(
    [ieplTaggedOnlyPost, directIeplPost, cloudFrontIxPost],
    'zh',
  );
  assert.equal(llZh.path, '/leased-line-vps/');
  assert.equal(llZh.rows.length, 2);
  assert.equal(llZh.directCount, 1);
  assert.equal(llZh.cloudFrontCount, 1);
  assert.equal(llZh.rows[0]?.directionLabel, '广州 → 香港');
  assert.equal(llZh.rows[0]?.internalRttLabel, '端内延迟 2.1 ms');
  assert.equal(llZh.rows[1]?.directionLabel, '上海 → 东京');
  assert(llZh.rows[1]?.accessDetailLabel.includes('阿里云 / 腾讯云 / 华为云'));

  const llEn = buildLeasedLineVpsHub(
    [ieplTaggedOnlyPost, directIeplPost, cloudFrontIxPost],
    'en',
  );
  assert.equal(llEn.path, '/en/leased-line-vps/');
  assert.equal(llEn.rows.length, 2);
  assert.equal(llEn.rows[0]?.directionLabel, 'Guangzhou → Hong Kong');
  assert.equal(llEn.rows[1]?.directionLabel, 'Shanghai → Tokyo');
  assert(
    llEn.rows[1]?.accessDetailLabel.includes(
      'Alibaba Cloud / Tencent Cloud / Huawei Cloud',
    ),
  );
  assert.ok(llEn.description.length <= 160);
});

test('Bilingual 404 error page paths map cleanly across locales without trailing-slash drift', () => {
  assert.equal(localeFromPathname('/404.html'), 'zh');
  assert.equal(localeFromPathname('/en/404/'), 'en');
  assert.equal(defaultAlternatePath('/404.html', 'zh'), '/en/404.html');
  assert.equal(defaultAlternatePath('/en/404/', 'en'), '/404/');
});

test('Pillar type and top country hubs emit curated guides, FAQs, SERP-length descriptions, and FAQPage JSON-LD', () => {
  const mk = (id, country, reviewType = 'vps') => ({
    id,
    data: {
      kind: 'review',
      draft: false,
      reviewType,
      title: `Vendor ${country} ${id} 测试记录`,
      permalink: `/reviews/${id}-20261230/`,
      description: '实测记录',
      vendor: `Vendor-${id}`,
      country,
      location: country,
      price: '$4.00 / 月起',
      geo: { city: country, latitude: 25.03, longitude: 121.56 },
      publishedAt: '2026-12-30',
      en: {
        permalink: `/en/reviews/${id}-20261230/`,
        title: `Vendor ${country} ${id} Benchmark Review`,
        description: 'Benchmark record.',
        location: country,
        city: country,
        price: 'From $4.00 / mo',
      },
    },
  });

  const fixturePosts = [
    ...['HK', 'JP', 'US', 'SG', 'TW', 'NL', 'DE'].flatMap((cc) => [
      mk(`${cc.toLowerCase()}-1`, cc, 'vps'),
      mk(`${cc.toLowerCase()}-2`, cc, 'vps'),
    ]),
    mk('dedi-hk', 'HK', 'dedicated'),
  ];

  const zhHubs = buildTopicHubs(fixturePosts, 'zh');
  const enHubs = buildTopicHubs(fixturePosts, 'en');

  for (const key of ['vps', 'dedicated']) {
    const zh = zhHubs.typeHubs.find((h) => h.key === key);
    const en = enHubs.typeHubs.find((h) => h.key === key);
    assert.ok(zh && en, `Missing type hub ${key}`);
    assert.ok(zh.guide && zh.guide.tiers.length === 3);
    assert.ok(en.guide && en.guide.tiers.length === 3);
    assert.equal(zh.faqs?.length, 3);
    assert.equal(en.faqs?.length, 3);
    assert.ok(
      zh.description.length <= 140,
      `ZH ${key} description too long (${zh.description.length}): ${zh.description}`,
    );
    assert.ok(
      en.description.length <= 160,
      `EN ${key} description too long (${en.description.length}): ${en.description}`,
    );
  }

  for (const code of ['HK', 'JP', 'US', 'SG', 'TW', 'NL']) {
    const zh = zhHubs.countryHubs.find((h) => h.key === code);
    const en = enHubs.countryHubs.find((h) => h.key === code);
    assert.ok(zh && en, `Missing country hub ${code}`);
    assert.ok(zh.guide && zh.guide.tiers.length === 3);
    assert.ok(en.guide && en.guide.tiers.length === 3);
    assert.equal(zh.faqs?.length, 3);
    assert.equal(en.faqs?.length, 3);
    assert.ok(
      zh.description.length <= 140,
      `ZH ${code} description too long (${zh.description.length}): ${zh.description}`,
    );
    assert.ok(
      en.description.length <= 160,
      `EN ${code} description too long (${en.description.length}): ${en.description}`,
    );
  }

  // Taiwan hub documents Chief Telecom AS17408 & TPIX peering without unreviewed vendor names
  const twZh = zhHubs.countryHubs.find((h) => h.key === 'TW');
  const twEn = enHubs.countryHubs.find((h) => h.key === 'TW');
  assert.ok(
    twZh.description.includes('AS17408') &&
      !JSON.stringify(twZh).includes('101'),
  );
  assert.ok(
    twEn.description.includes('AS17408') &&
      !JSON.stringify(twEn).includes('101'),
  );

  // Uncurated country hubs fall back cleanly without empty FAQPage schema
  const deEn = enHubs.countryHubs.find((h) => h.key === 'DE');
  assert.equal(deEn.guide, undefined);
  assert.equal(deEn.faqs, undefined);

  const canonical = new URL('https://lowendaff.com/en/countries/tw/');
  const faqSchema = structuredData({
    title: twEn.title,
    description: twEn.description,
    canonical,
    locale: 'en',
    items: [{ name: 'Sample TW VPS', path: '/en/reviews/tw-1-20261230/' }],
    faqs: twEn.faqs,
  });
  const graph = faqSchema['@graph'];
  const webPage = graph.find((n) => n['@type'] === 'WebPage');
  const faqNode = graph.find((n) => n['@type'] === 'FAQPage');
  assert.ok(faqNode, 'Expected FAQPage node in JSON-LD graph');
  assert.equal(faqNode.inLanguage, 'en');
  assert.equal(faqNode.mainEntity.length, 3);
  assert.equal(faqNode.mainEntity[0]['@type'], 'Question');
  assert.equal(faqNode.mainEntity[0].acceptedAnswer['@type'], 'Answer');
  assert.deepEqual(webPage.hasPart, [{ '@id': `${canonical.href}#faq` }]);
});
