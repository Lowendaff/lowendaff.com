import assert from 'node:assert/strict';
import { test } from 'node:test';
import { parseReadableReview } from '../src/lib/readable-review.ts';
import { compactRouteHops } from '../src/lib/route-hops.ts';
import {
  collectPostUnlockFlags,
  extractUnlockFlagCodes,
  isMailConnectivityTable,
  isUnlockTable,
  resolveMailStatusBadge,
  resolveUnlockPlatformIcon,
  resolveUnlockStatusBadge,
} from '../src/lib/unlock-media.ts';

const options = {
  format: 'review-markdown',
  archiveSnapshot: 'https://example.com/source',
};
const convert = (body, extra = {}) =>
  parseReadableReview(
    `---\nformat: review-markdown\n---\n\n${body}\n`,
    { ...options, ...extra },
    'fixture',
    'fixture.mdx',
  );
const table = '| Name | Result |\n| --- | --- |\n| Alpha | N/A |';

test('route display merges only adjacent, fully unanswered TTLs within a destination', () => {
  const headers = ['跳数', 'IP', 'RTT 1', 'RTT 2'];
  const rows = [
    ['1', '无应答', '—', '—'],
    ['2', '*', '*', '*'],
    ['3', '192.0.*.*', '*', '0 ms'],
    ['4', '超时', '', ''],
    ['6', '–', '–', '–'],
    ['7', '–', '–', '–'],
    ['7', '203.0.113.7', '9 ms', '*'],
    ['8', '', '', ''],
    ['9', '*', '*', '*'],
    ['10', '*', '*', '*'],
  ];
  const original = structuredClone(rows);
  assert.deepEqual(compactRouteHops(headers, rows), [
    { first: 1, last: 2 },
    rows[2],
    { first: 4, last: 4 },
    { first: 6, last: 6 },
    { first: 7, last: 7 },
    rows[6],
    rows[7],
    { first: 9, last: 10 },
  ]);
  assert.deepEqual(rows, original);
  assert.deepEqual(compactRouteHops(['节点', ...headers.slice(1)], rows), rows);
});

test('GFM cells preserve escaped pipes, literal formatting, entities and missing-data states', () => {
  const review = convert(
    '## System\n\n| Name | Value |\n| --- | --- |\n| a\\|b | &#123;value&#125; |\n| \\*literal\\* | busy |\n| Empty | |',
  );
  assert.deepEqual(review.sections[0].blocks[0].rows, [
    ['a|b', '{value}'],
    ['*literal*', 'busy'],
    ['Empty', ''],
  ]);
});
test('paragraphs, links, quotes and images stay structured without author HTML', () => {
  const review = convert(
    '## Buy\n\n[Buy](https://example.com/buy) and **bold**.\n\n> Keep `N/A`.\n\n![Graph](https://example.com/graph.png)',
    { purchaseUrl: 'https://example.com/buy' },
  );
  const blocks = review.sections[0].blocks;
  assert.match(blocks[0].html, /rel="noopener noreferrer sponsored"/);
  assert.match(blocks[0].html, /<strong>bold<\/strong>/);
  assert.equal(blocks[1].html, 'Keep <code>N/A</code>.');
  assert.equal(blocks[2].type, 'image');
});
test('stable IDs survive edits and insertion of an unrelated preceding section', () => {
  const first = convert(`## System\n\n${table}`).sections[0];
  const updated = convert(
    `## Other\n\n${table}\n\n## System\n\n${table.replace('N/A', 'changed')}`,
  ).sections[1];
  assert.equal(first.id, updated.id);
  assert.equal(first.blocks[0].id, updated.blocks[0].id);
});
test('third and fourth level headings retain group semantics and reset between sections', () => {
  const review = convert(
    `## Unlock\n\n### IPv4\n\n#### AIGC\n\n${table}\n\n#### Multination\n\n${table}\n\n## System\n\n${table}`,
  );
  assert.deepEqual(
    review.sections[0].blocks
      .filter((b) => b.type === 'table')
      .map((b) => b.headings),
    [
      ['IPv4', 'AIGC'],
      ['IPv4', 'Multination'],
    ],
  );
  assert.deepEqual(review.sections[1].blocks[0].headings, []);
});
for (const row of ['| missing |', '| extra | value | third |']) {
  test(`reject ragged table: ${row}`, () => {
    assert.throws(
      () => convert(`## System\n\n| Name | Value |\n| --- | --- |\n${row}`),
      /fixture\.mdx:\d+:.*header width/,
    );
  });
}
test('ambiguous headings and unsupported blocks fail with a file and line', () => {
  for (const body of [
    'Before heading',
    '## System\n\n#### Skipped group',
    '## System\n\n## System',
    '## System\n\n<div>HTML</div>',
    '## System\n\n- unsupported list',
  ])
    assert.throws(() => convert(body), /fixture\.mdx:\d+:/);
});
test('unsafe links and competing data sources are rejected', () => {
  assert.throws(
    () => convert('## Buy\n\n[Bad](javascript:alert)'),
    /Links must/,
  );
  assert.throws(
    () => convert(`## System\n\n${table}`, { review: {} }),
    /cannot also define review/,
  );
});

test('raw output preserves indentation and markup without interpreting it as MDX', () => {
  const output = 'Device: /dev/sda\n  RAW: {value} <script> & 100%';
  const review = convert(
    '## 磁盘性能测试\n\n### SMART\n\n```text\n' + output + '\n```',
  );
  const block = review.sections[0].blocks.at(-1);
  assert.equal(block.type, 'code');
  assert.equal(block.text, output);
  assert.equal(block.language, 'text');
  assert.deepEqual(block.headings, ['SMART']);
});

test('new reviews need no invented archive source and keep local image paths', () => {
  const review = convert(
    '## 系统信息\n\n![Hardware topology](/archive-assets/example/topology.png)',
    { archiveSnapshot: undefined },
  );
  assert.equal(review.source, undefined);
  assert.equal(
    review.sections[0].blocks[0].src,
    '/archive-assets/example/topology.png',
  );
});

test('standalone Bilibili links and BV IDs become videos, preserving parts and author labels', () => {
  const bvid = 'BV1P3411W7dj';
  const direct = 'https://www.bilibili.com/video/' + bvid + '/';
  const { blocks } = convert(
    '## 评\n\n' +
      direct +
      '?p=2&spm_id_from=333\n\n[线路实录](https://m.bilibili.com/video/' +
      bvid +
      ')\n\n' +
      bvid,
  ).sections[0];
  assert.deepEqual(
    blocks.map(({ type, src, text }) => [type, src, text]),
    [
      ['bilibili', direct + '?p=2', undefined],
      ['bilibili', direct, '线路实录'],
      ['bilibili', direct, undefined],
    ],
  );
});

test('prose, code, short links and lookalike URLs never become embeds', () => {
  const path = '/video/BV1P3411W7dj/';
  const full = 'https://www.bilibili.com' + path;
  for (const prose of [
    '另见 [视频](' + full + ')。',
    '`' + full + '`',
    'https://b23.tv/test',
    'https://www.bilibili.com.example.org' + path,
    'https://www.bilibili.com@other.example' + path,
    'https://other@www.bilibili.com' + path,
    full + '?p=0',
    full + '?p=1&p=2',
    full.replace('BV1P3411W7dj', 'invalid'),
    full.replace('https:', 'http:'),
  ])
    assert.equal(
      convert('## 评\n\n' + prose).sections[0].blocks[0].type,
      'paragraph',
      prose,
    );
});

test('streaming unlock platform icons and multi-region flag codes resolve deterministically', () => {
  assert.equal(
    isUnlockTable(['服务', '状态', '区域', '解锁方式', '检测备注']),
    true,
  );
  assert.equal(isUnlockTable(['跳数', '应答地址（脱敏）', 'ASN']), false);
  assert.deepEqual(extractUnlockFlagCodes('JP'), ['JP']);
  assert.deepEqual(extractUnlockFlagCodes('HK/MO'), ['HK', 'MO']);
  assert.deepEqual(extractUnlockFlagCodes('UK'), ['UK']);
  assert.deepEqual(extractUnlockFlagCodes('—'), []);
  assert.deepEqual(extractUnlockFlagCodes('待填写'), []);

  assert.deepEqual(resolveUnlockStatusBadge('可用'), {
    icon: 'check-circle-line',
    tone: 'unlocked',
  });
  assert.deepEqual(resolveUnlockStatusBadge('仅自制内容'), {
    icon: 'check-circle-line',
    tone: 'partial',
  });
  for (const partialStatus of [
    '仅网页端',
    'Web Only',
    '仅客户端',
    'App Only',
    '可用（IDC）',
    'Unlocked (IDC)',
    '只读可用',
    'Read-Only',
  ]) {
    assert.deepEqual(
      resolveUnlockStatusBadge(partialStatus),
      {
        icon: 'check-circle-line',
        tone: 'partial',
      },
      `Expected partial badge for ${partialStatus}`,
    );
  }
  assert.equal(isMailConnectivityTable(['邮件服务商', '连通状态']), true);
  assert.equal(
    isMailConnectivityTable(['Mail Provider', 'Connectivity']),
    true,
  );
  assert.equal(isMailConnectivityTable(['服务', '状态']), false);
  assert.deepEqual(resolveMailStatusBadge('可达（SMTP 220）'), {
    icon: 'check-circle-line',
    tone: 'unlocked',
  });
  assert.deepEqual(resolveMailStatusBadge('Reachable (SMTP 220)'), {
    icon: 'check-circle-line',
    tone: 'unlocked',
  });
  assert.deepEqual(resolveMailStatusBadge('远端拒绝（SMTP 554）'), {
    icon: 'question-line',
    tone: 'partial',
  });
  assert.deepEqual(resolveMailStatusBadge('Remote Rejected (SMTP 554)'), {
    icon: 'question-line',
    tone: 'partial',
  });
  assert.deepEqual(resolveMailStatusBadge('25 端口封锁'), {
    icon: 'close-circle-line',
    tone: 'blocked',
    mutedText: true,
  });
  assert.deepEqual(resolveMailStatusBadge('No Address'), {
    icon: 'close-circle-line',
    tone: 'blocked',
    mutedText: true,
  });
  assert.deepEqual(resolveUnlockStatusBadge('不支持'), {
    icon: 'close-circle-line',
    tone: 'blocked',
    mutedText: true,
  });
  assert.deepEqual(resolveUnlockStatusBadge('WAF 拦截'), {
    icon: 'close-circle-line',
    tone: 'blocked',
  });
  assert.deepEqual(resolveUnlockStatusBadge('结果未确定'), {
    icon: 'question-line',
    tone: 'unknown',
  });
  assert.deepEqual(resolveUnlockStatusBadge('超时'), {
    icon: 'question-line',
    tone: 'unknown',
  });
  assert.equal(resolveUnlockStatusBadge('—'), null);
  assert.equal(resolveUnlockStatusBadge('待填写'), null);

  for (const name of [
    'Netflix',
    'YouTube Premium',
    'Disney+',
    'Prime Video',
    'Apple TV+',
    'Spotify',
    'Bahamut Anime',
    'Bilibili',
    'Bilibili 港澳台',
    'U-NEXT',
    'TVer',
    'BBC iPlayer',
    'myTV SUPER',
    '未知流媒体服务',
  ]) {
    const spec = resolveUnlockPlatformIcon(name);
    assert.match(spec.viewBox, /^0 \d+ (24 (14|16|18|24)|48 48)$/);
    assert.ok(spec.body.includes('<path') || spec.body.includes('<rect'));
  }

  for (const brandName of [
    '爱奇艺国际版',
    'iQIYI',
    'Google Gemini',
    'Grok',
    'Meta AI',
    'Google Search',
    'Wikipedia',
    'Gmail',
    'Outlook',
    'Yahoo',
    'iCloud',
    'Proton Mail',
    'Fastmail',
    'QQ Mail',
    '163 Mail',
    'Mail.ru',
    'GMX',
  ]) {
    const spec = resolveUnlockPlatformIcon(brandName, 'mail-line');
    assert.equal(
      Boolean(spec.isFallback),
      false,
      `Expected non-fallback brand icon for ${brandName}`,
    );
    assert.ok(spec.body.includes('<path') || spec.body.includes('<rect'));
  }

  assert.deepEqual(
    resolveUnlockPlatformIcon('Bilibili 港澳台'),
    resolveUnlockPlatformIcon('Bilibili'),
  );

  const parsed = convert(
    '## 服务解锁测试\n\n### IPv4\n\n#### Multination\n\n| 服务 | 状态 | 区域 | 解锁方式 | 检测备注 |\n| --- | --- | --- | --- | --- |\n| Netflix | 可用 | HK/MO | 原生 | — |\n| Disney+ | 可用 | ES | 原生 | — |',
  );
  assert.deepEqual(collectPostUnlockFlags({ review: parsed }).sort(), [
    'ES',
    'HK',
    'MO',
  ]);
});

test('isExoticPost strictly matches the 44 canonical exotic territories unless explicitly overridden', async () => {
  const { EXOTIC_TERRITORIES, isExoticPost } =
    await import('../src/lib/exotic.ts');
  assert.equal(EXOTIC_TERRITORIES.length, 44);
  assert.equal(isExoticPost({ data: { country: 'AR' } }), true);
  assert.equal(isExoticPost({ data: { country: 'PA' } }), true);
  for (const code of ['SE', 'IN', 'PK', 'VN', 'BD', 'IQ', 'HK', 'US', 'JP']) {
    assert.equal(
      isExoticPost({
        data: { country: code },
      }),
      false,
      `Expected ${code} outside 44-territory list to be excluded`,
    );
  }
  assert.equal(isExoticPost({ data: { country: 'AR', exotic: false } }), false);
  assert.equal(isExoticPost({ data: { country: 'IQ', exotic: true } }), true);
});

test('bare @-bandwidth specs never become mailto autolinks while explicit mailto links remain valid', () => {
  const review = convert(
    '## 买\n\n' +
      '| 套餐 | 流量 | 购买 |\n' +
      '| --- | --- | --- |\n' +
      '| ams.p1.micro | 2000GB@2.5Gbps | [立即购买](https://example.com/buy) |\n' +
      '| 2C-8GiB | 8TiB@2.5Gbps | [联系商务](mailto:ads@example.com) |\n\n' +
      '实测规格为 1000GB@2.5Gbps 与 CPU@3.50GHz；商务联系：[ads@example.com](mailto:ads@example.com) 或 <ops@example.com>。',
  );
  const tableBlock = review.sections[0].blocks[0];
  assert.equal(tableBlock.type, 'table');
  assert.deepEqual(tableBlock.rows, [
    ['ams.p1.micro', '2000GB@2.5Gbps', '立即购买'],
    ['2C-8GiB', '8TiB@2.5Gbps', '联系商务'],
  ]);
  assert.deepEqual(tableBlock.links, {
    '0:2': { href: 'https://example.com/buy' },
    '1:2': { href: 'mailto:ads@example.com' },
  });

  const paraBlock = review.sections[0].blocks[1];
  assert.equal(paraBlock.type, 'paragraph');
  assert.doesNotMatch(paraBlock.html, /mailto:1000GB@2\.5Gbps/);
  assert.doesNotMatch(paraBlock.html, /mailto:CPU@3\.50GHz/);
  assert.match(paraBlock.html, /href="mailto:ads@example\.com"/);
  assert.match(paraBlock.html, /href="mailto:ops@example\.com"/);
});

test('localizeReviewForEn deterministically translates benchmark sections and maps English unlock & route models with zero CJK residue', async () => {
  const fs = await import('node:fs');
  const path = await import('node:path');
  const { localizeReviewForEn } = await import('../src/lib/review-i18n.ts');
  const { reviewModel } = await import('../src/lib/review-model.ts');

  const postsDir = path.resolve(process.cwd(), 'src/content/posts');
  const files = fs
    .readdirSync(postsDir)
    .filter((f) => f.endsWith('.mdx'))
    .sort();
  assert.ok(files.length >= 19);

  const hasCjk = (s) => /[\p{Script=Han}，。、；：（）]/u.test(s);
  for (const file of files) {
    const raw = fs.readFileSync(path.join(postsDir, file), 'utf8');
    const review = parseReadableReview(
      raw,
      { format: 'review-markdown', affiliate: true },
      file.replace(/\.mdx$/, ''),
      file,
    );
    const localized = localizeReviewForEn(review, {
      affiliate: true,
      en: {
        buyMarkdown:
          '| Plan | CPU | RAM | Price | Order |\n| --- | --- | --- | --- | --- |\n| Mini | 1 vCPU | 1 GB | $6.50/mo | [Order Now](https://example.com/order) |\n\nAffiliate disclosure: We may earn a commission.',
        verdictMarkdown:
          'Clean CN2 GIA return routes across all three carriers.',
      },
    });
    const model = reviewModel(localized, 'en');
    assert.ok(model.navigation.some((n) => n.id === 'purchase'));
    assert.ok(model.hardware.length >= 4);
    assert.ok(model.routing.length >= 1);

    const buyTable = model.section('Plans & Pricing').blocks[0];
    assert.equal(buyTable.type, 'table');
    assert.deepEqual(buyTable.links, {
      '0:4': { href: 'https://example.com/order', sponsored: true },
    });

    for (const sec of localized.sections) {
      assert.equal(hasCjk(sec.title), false, `${file} section: ${sec.title}`);
      for (const b of sec.blocks) {
        if (b.type === 'heading') {
          assert.equal(hasCjk(b.text), false, `${file} h${b.level}: ${b.text}`);
        } else if (b.type === 'paragraph' || b.type === 'quote') {
          assert.equal(hasCjk(b.html), false, `${file} p: ${b.html}`);
        } else if (b.type === 'image' && b.alt) {
          assert.equal(hasCjk(b.alt), false, `${file} img: ${b.alt}`);
        } else if (b.type === 'table') {
          for (const h of b.headings ?? [])
            assert.equal(hasCjk(h), false, `${file} th-group: ${h}`);
          for (const h of b.headers ?? [])
            assert.equal(hasCjk(h), false, `${file} th: ${h}`);
          for (const row of b.rows ?? []) {
            for (const cell of row)
              assert.equal(hasCjk(cell), false, `${file} td: ${cell}`);
          }
        }
      }
    }
  }

  const enUnlock = localizeReviewForEn(
    convert(
      '## 服务解锁测试\n\n### IPv4\n\n#### 亚洲平台\n\n| 服务 | 状态 | 区域 | 解锁方式 | 检测备注 |\n| --- | --- | --- | --- | --- |\n| Bilibili 港澳台 | 可用 | HK | 原生 | — |\n| Netflix | 仅自制内容 | US | 原生 | — |\n| TikTok | WAF 拦截 | — | — | — |',
    ),
  );
  const tbl = enUnlock.sections[0].blocks.find((b) => b.type === 'table');
  assert.equal(isUnlockTable(tbl.headers), true);
  assert.deepEqual(resolveUnlockStatusBadge(tbl.rows[0][1]), {
    icon: 'check-circle-line',
    tone: 'unlocked',
  });
  assert.deepEqual(resolveUnlockStatusBadge(tbl.rows[1][1]), {
    icon: 'check-circle-line',
    tone: 'partial',
  });
  assert.deepEqual(resolveUnlockStatusBadge(tbl.rows[2][1]), {
    icon: 'close-circle-line',
    tone: 'blocked',
  });
  assert.deepEqual(
    resolveUnlockPlatformIcon('Bilibili HK/MO/TW'),
    resolveUnlockPlatformIcon('Bilibili'),
  );
  assert.deepEqual(collectPostUnlockFlags({ review: enUnlock }), ['HK', 'US']);
});

test('single-tilde ranges and approximations never become <del> strikethrough while ~~double-tilde~~ works', () => {
  const doc = convert(
    '## 评\n\n除 15~1000GB NVMe 系统盘外默认挂载 1TB、可在 500GB~10TB 间选配，支持 1~6 个 IPv4 及 0~16 个 IPv6（~~旧版规则~~）。',
  );
  const para = doc.sections[0].blocks[0];
  assert.equal(para.type, 'paragraph');
  assert.ok(para.html.includes('15~1000GB NVMe'));
  assert.ok(para.html.includes('500GB~10TB'));
  assert.ok(para.html.includes('1~6 个 IPv4 及 0~16 个 IPv6'));
  assert.ok(para.html.includes('<del>旧版规则</del>'));
  assert.equal((para.html.match(/<del>/g) ?? []).length, 1);
});
