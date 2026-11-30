import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  structuredData,
  serializeJsonLd,
  markdownText,
  toIsoDateTimeCst,
} from '../src/lib/seo.ts';
import { buildTopicHubs } from '../src/lib/topic-hubs.ts';
import { buildShareLinks } from '../src/lib/share.ts';
import {
  defaultAlternatePath,
  localeFromPathname,
  localePath,
  vendorDisplayName,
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
  assert.equal(single.vendorHubs.length, 0);
  assert.equal(single.countryHubHref('HK'), '/tags/?country=HK');
  assert.equal(single.vendorHubHref('GoMami'), '/tags/?merchant=GoMami');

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
  assert.equal(singleEn.vendorHubHref('物语云'), '/en/tags/?merchant=WuyuIDC');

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
