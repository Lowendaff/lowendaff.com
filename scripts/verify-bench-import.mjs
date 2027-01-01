import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { isDeepStrictEqual } from 'node:util';
import * as prettier from 'prettier';
import {
  maskCidrPrefix,
  maskIpAddress,
  maskSocketEndpoint,
  renderBenchReport,
  sanitizeBgpSvg,
} from '../src/lib/bench-report-import.ts';
import {
  parseReadableReview,
  STANDARD_DEDICATED_SECTIONS,
  STANDARD_ROUTE_HEADERS,
  STANDARD_VPS_SECTIONS,
} from '../src/lib/readable-review.ts';

const root = new URL('../', import.meta.url);
const readJson = async (relPath) =>
  JSON.parse(await readFile(new URL(relPath, root), 'utf8'));

const KNOWN_SCHEMA_KEYWORDS = new Set([
  '$schema',
  '$id',
  'title',
  'description',
  '$defs',
  '$ref',
  'type',
  'const',
  'enum',
  'required',
  'properties',
  'patternProperties',
  'additionalProperties',
  'items',
  'prefixItems',
  'minItems',
  'maxItems',
  'minimum',
  'maximum',
  'oneOf',
  'anyOf',
  'allOf',
  'if',
  'then',
  'else',
  'not',
]);

function matchesJsonType(value, expected) {
  switch (expected) {
    case 'null':
      return value === null;
    case 'boolean':
      return typeof value === 'boolean';
    case 'string':
      return typeof value === 'string';
    case 'number':
      return typeof value === 'number' && Number.isFinite(value);
    case 'integer':
      return typeof value === 'number' && Number.isInteger(value);
    case 'array':
      return Array.isArray(value);
    case 'object':
      return (
        typeof value === 'object' && value !== null && !Array.isArray(value)
      );
    default:
      throw new Error(`Unsupported JSON Schema type "${expected}"`);
  }
}

function validateJsonSchema(value, schema, rootSchema = schema, path = '$') {
  if (typeof schema === 'boolean') {
    return schema ? [] : [`${path}: disallowed by false schema`];
  }
  for (const key of Object.keys(schema)) {
    if (!KNOWN_SCHEMA_KEYWORDS.has(key)) {
      throw new Error(`Unhandled JSON Schema keyword "${key}" at ${path}`);
    }
  }
  const errors = [];
  if (schema.$ref) {
    const prefix = '#/$defs/';
    if (!schema.$ref.startsWith(prefix)) {
      throw new Error(`Unsupported $ref "${schema.$ref}" at ${path}`);
    }
    const defName = schema.$ref.slice(prefix.length);
    const target = rootSchema.$defs?.[defName];
    if (target === undefined) {
      throw new Error(`Missing $defs.${defName} referenced at ${path}`);
    }
    errors.push(...validateJsonSchema(value, target, rootSchema, path));
  }

  if (schema.type !== undefined) {
    const allowed = Array.isArray(schema.type) ? schema.type : [schema.type];
    if (!allowed.some((t) => matchesJsonType(value, t))) {
      errors.push(`${path}: expected type ${allowed.join('|')}`);
      return errors;
    }
  }
  if ('const' in schema && !isDeepStrictEqual(value, schema.const)) {
    errors.push(`${path}: expected const ${JSON.stringify(schema.const)}`);
  }
  if (
    schema.enum &&
    !schema.enum.some((item) => isDeepStrictEqual(value, item))
  ) {
    errors.push(`${path}: value not in enum`);
  }
  if (typeof value === 'number') {
    if (schema.minimum !== undefined && value < schema.minimum) {
      errors.push(`${path}: ${value} < minimum ${schema.minimum}`);
    }
    if (schema.maximum !== undefined && value > schema.maximum) {
      errors.push(`${path}: ${value} > maximum ${schema.maximum}`);
    }
  }
  if (Array.isArray(value)) {
    if (schema.minItems !== undefined && value.length < schema.minItems) {
      errors.push(
        `${path}: length ${value.length} < minItems ${schema.minItems}`,
      );
    }
    if (schema.maxItems !== undefined && value.length > schema.maxItems) {
      errors.push(
        `${path}: length ${value.length} > maxItems ${schema.maxItems}`,
      );
    }
    let startIdx = 0;
    if (Array.isArray(schema.prefixItems)) {
      startIdx = schema.prefixItems.length;
      for (let i = 0; i < Math.min(value.length, startIdx); i += 1) {
        errors.push(
          ...validateJsonSchema(
            value[i],
            schema.prefixItems[i],
            rootSchema,
            `${path}[${i}]`,
          ),
        );
      }
    }
    if ('items' in schema) {
      for (let i = startIdx; i < value.length; i += 1) {
        errors.push(
          ...validateJsonSchema(
            value[i],
            schema.items,
            rootSchema,
            `${path}[${i}]`,
          ),
        );
      }
    }
  }
  if (typeof value === 'object' && value !== null && !Array.isArray(value)) {
    if (Array.isArray(schema.required)) {
      for (const reqKey of schema.required) {
        if (!Object.hasOwn(value, reqKey)) {
          errors.push(`${path}: missing required property "${reqKey}"`);
        }
      }
    }
    const evaluated = new Set();
    if (schema.properties) {
      for (const [propKey, propSchema] of Object.entries(schema.properties)) {
        if (Object.hasOwn(value, propKey)) {
          evaluated.add(propKey);
          errors.push(
            ...validateJsonSchema(
              value[propKey],
              propSchema,
              rootSchema,
              `${path}.${propKey}`,
            ),
          );
        }
      }
    }
    if (schema.patternProperties) {
      for (const [pattern, patSchema] of Object.entries(
        schema.patternProperties,
      )) {
        const re = new RegExp(pattern);
        for (const propKey of Object.keys(value)) {
          if (re.test(propKey)) {
            evaluated.add(propKey);
            errors.push(
              ...validateJsonSchema(
                value[propKey],
                patSchema,
                rootSchema,
                `${path}.${propKey}`,
              ),
            );
          }
        }
      }
    }
    if ('additionalProperties' in schema) {
      for (const propKey of Object.keys(value)) {
        if (!evaluated.has(propKey)) {
          errors.push(
            ...validateJsonSchema(
              value[propKey],
              schema.additionalProperties,
              rootSchema,
              `${path}.${propKey}`,
            ),
          );
        }
      }
    }
  }
  if (Array.isArray(schema.allOf)) {
    for (const sub of schema.allOf) {
      errors.push(...validateJsonSchema(value, sub, rootSchema, path));
    }
  }
  if (Array.isArray(schema.anyOf)) {
    const ok = schema.anyOf.some(
      (sub) => validateJsonSchema(value, sub, rootSchema, path).length === 0,
    );
    if (!ok) errors.push(`${path}: matched 0 schemas in anyOf`);
  }
  if (Array.isArray(schema.oneOf)) {
    let matches = 0;
    const branchErrors = [];
    for (const sub of schema.oneOf) {
      const subErrs = validateJsonSchema(value, sub, rootSchema, path);
      if (subErrs.length === 0) matches += 1;
      else branchErrors.push(subErrs[0]);
    }
    if (matches !== 1) {
      errors.push(
        `${path}: matched ${matches} schemas in oneOf (${branchErrors.slice(0, 2).join('; ')})`,
      );
    }
  }
  if ('not' in schema) {
    if (validateJsonSchema(value, schema.not, rootSchema, path).length === 0) {
      errors.push(`${path}: matched forbidden "not" schema`);
    }
  }
  if ('if' in schema) {
    const condOk =
      validateJsonSchema(value, schema.if, rootSchema, path).length === 0;
    if (condOk && 'then' in schema) {
      errors.push(...validateJsonSchema(value, schema.then, rootSchema, path));
    } else if (!condOk && 'else' in schema) {
      errors.push(...validateJsonSchema(value, schema.else, rootSchema, path));
    }
  }
  return errors;
}

test('Official v0.1.4 JSON Schemas strictly validate VPS & Dedicated fixtures and cross-reject wrong platform types', async () => {
  const [reportSchema, vpsSchema, dedicatedSchema, vpsReport, dedReport] =
    await Promise.all([
      readJson('schemas/bench/lowendaff-bench-report.schema.json'),
      readJson('schemas/bench/lowendaff-bench-vps.schema.json'),
      readJson('schemas/bench/lowendaff-bench-dedicated.schema.json'),
      readJson('tests/fixtures/bench/vps-v0.1.2.json'),
      readJson('tests/fixtures/bench/dedicated-v0.1.2.json'),
    ]);

  assert.deepEqual(validateJsonSchema(vpsReport, reportSchema), []);
  assert.deepEqual(validateJsonSchema(vpsReport, vpsSchema), []);
  assert(
    validateJsonSchema(vpsReport, dedicatedSchema).length > 0,
    'Dedicated schema must reject VPS report',
  );

  assert.deepEqual(validateJsonSchema(dedReport, reportSchema), []);
  assert.deepEqual(validateJsonSchema(dedReport, dedicatedSchema), []);
  assert(
    validateJsonSchema(dedReport, vpsSchema).length > 0,
    'VPS schema must reject Dedicated report',
  );
});

test('VPS v0.1.4 fixture renders all 9 standard sections, ECharts telemetry, v0.1.4 IP quality & unlock mode, and masks show_ip=true addresses', async () => {
  const vpsReport = await readJson('tests/fixtures/bench/vps-v0.1.2.json');
  const rendered = renderBenchReport(
    vpsReport,
    {
      vendor: 'GoMami',
      country: 'HK',
      location: '香港',
      geo: { city: '香港', latitude: 22.27832, longitude: 114.17469 },
      publishedAt: '2026-11-25',
      testedAt: '2026-11-25 18:06 CST',
      tags: ['EPYC', '三网优化'],
      affiliate: true,
      tosUrl: 'https://gomami.io/tos',
      aupUrl: 'https://gomami.io/aup',
      plans: [
        {
          name: '🌋HKG.Turin.Mini',
          cpu: '2x vCPUs',
          memory: '4GB Memory',
          disk: '100GB NVME SSD',
          traffic: '1000GB Traffic',
          port: '2Gbps VirtIO Port',
          features: 'China Mainland Optimized Pro',
          url: 'https://gomami.io/aff.php?aff=192&pid=14',
        },
        {
          name: '🌋HKG.Turin.Pro',
          cpu: '6x vCPUs',
          memory: '16GB Memory',
          disk: '180GB NVME SSD',
          traffic: '5000GB Traffic',
          port: '5Gbps VirtIO Port',
          features: 'Windows-ready ⊞ · China Mainland Optimized Pro',
          url: 'https://gomami.io/aff.php?aff=192&pid=16',
        },
      ],
    },
    { assetSlug: 'fixture-vps' },
  );

  assert.equal(rendered.reviewType, 'vps');
  assert.equal(
    rendered.permalink,
    '/reviews/gomami-香港-amd-epyc-9575f-64-core-processor-vps-测试记录-20261125/',
  );
  assert.deepEqual(rendered.omittedSections, []);
  assert.equal(rendered.assets.length, 1);

  // Even when show_ip: true in raw JSON, neither MDX, notes, nor BGP SVG may leak raw host IP / CIDR
  assert(!rendered.mdx.includes('198.51.100.42'));
  assert(!rendered.mdx.includes('198.51.100.0/24'));
  assert(!rendered.mdx.includes('17.253.85.201'));
  assert(rendered.mdx.includes('`198.51.*.*`'));
  assert(rendered.mdx.includes('198.51.\\*.\\*/24'));
  assert(
    rendered.mdx.includes(
      '数据源备注：IP2Location：HTTP 429 on `198.51.*.*`。',
    ),
  );
  assert(!rendered.assets[0].content.includes('198.51.100.42'));
  assert(rendered.assets[0].content.includes('198.51.*.*/24'));

  // Parse through the real readable-review parser and check section/table contracts
  const parsed = parseReadableReview(
    rendered.mdx,
    rendered.frontmatter,
    'fixture-vps',
    'fixture-vps.mdx',
  );
  const titles = parsed.sections.map((s) => s.title);
  assert(titles.includes('买'));
  assert(
    rendered.mdx.includes(
      '商家条款：[服务条款（ToS）](https://gomami.io/tos) · [合理使用政策（AUP）](https://gomami.io/aup)',
    ),
  );
  const buyTable = parsed.sections
    .find((s) => s.title === '买')
    .blocks.find((b) => b.type === 'table');
  assert.deepEqual(buyTable.links, {
    '0:7': {
      href: 'https://gomami.io/aff.php?aff=192&pid=14',
      sponsored: true,
    },
    '1:7': {
      href: 'https://gomami.io/aff.php?aff=192&pid=16',
      sponsored: true,
    },
  });
  for (const required of STANDARD_VPS_SECTIONS) {
    assert(titles.includes(required), `Missing section: ${required}`);
  }

  // Verify vm-cpu-telemetry block & uptime/load
  const sysSec = parsed.sections.find((s) => s.title === '系统信息');
  assert(
    sysSec.blocks.some(
      (b) => b.type === 'code' && b.language === 'vm-cpu-telemetry',
    ),
  );
  assert(rendered.mdx.includes('140 天 13 小时 19 分'));
  assert(rendered.mdx.includes('0.02 / 0.01 / 0.00'));

  // Verify split 路由宣告 ASN vs RIR org + v0.1.4 city/timezone/asn_usage divergence/dual_isp
  assert(rendered.mdx.includes('| 路由宣告 ASN | AS36002 |'));
  assert(
    rendered.mdx.includes(
      '| RIR 网段登记标识（org） | Hong-Kong-Broadband-Network-Limited |',
    ),
  );
  assert(
    rendered.mdx.includes('| 所在城市 | Kwai Chung, Kwai Tsing District |'),
  );
  assert(rendered.mdx.includes('| 时区 | Asia/Hong\\_Kong |'));
  assert(
    rendered.mdx.includes(
      '| ASN 类型 | 住宅宽带（Residential）（IPRegistry: 数据中心（Hosting）） |',
    ),
  );
  assert(rendered.mdx.includes('| 机构类型 | 数据中心（Hosting）（双 ISP） |'));

  // Verify 5-column 服务解锁测试 with 原生 / DNS / —
  const unlockSec = parsed.sections.find((s) => s.title === '服务解锁测试');
  const unlockTables = unlockSec.blocks.filter((b) => b.type === 'table');
  assert.equal(unlockTables.length, 2);
  for (const tbl of unlockTables) {
    assert.deepEqual(tbl.headers, [
      '服务',
      '状态',
      '区域',
      '解锁方式',
      '检测备注',
    ]);
  }
  assert(rendered.mdx.includes('| Netflix | 可用 | HK | 原生 | — |'));
  assert(rendered.mdx.includes('| ChatGPT | 不支持 | — | — | ProxyDetected |'));
  assert(rendered.mdx.includes('| Bahamut Anime | 可用 | HK | DNS | — |'));

  // Verify 7-Zip & y-cruncher utilization, Cloudflare & Apple CDN split tables, and v0.1.5 TCP latency
  assert(rendered.mdx.includes('188%'));
  assert(rendered.mdx.includes('193.72'));
  assert(rendered.mdx.includes('worker\\_faults'));
  assert(rendered.mdx.includes('## TCP 延迟测试'));
  assert(rendered.mdx.includes('### IPv4 · 中国大陆常规节点'));
  assert(rendered.mdx.includes('### IPv4 · 中国大陆优化线路'));
  assert(rendered.mdx.includes('### IPv4 · 国际与公共节点'));
  assert(
    rendered.mdx.includes(
      '| 广州电信 | AS4134 · TCP 80 | 11.42 / 12.15 | 11.98 / 13.50 | 14.12 / 0.48 | 0.0%（20/20） |',
    ),
  );
  assert(rendered.mdx.includes('5.0%（19/20） · 备用'));
  assert(rendered.mdx.includes('100% 丢包（0/20）'));
  assert(rendered.mdx.includes('失败（bind failed on 198.51.\\*.\\*）'));
  assert(!rendered.mdx.includes('113.96.20.1'));

  // Verify v0.1.4 backward compatibility: no network.tcping does NOT add TCP 延迟测试 to omittedSections
  const v014Report = structuredClone(vpsReport);
  v014Report.version = '0.1.4';
  v014Report.runs = v014Report.runs.filter((r) => r.id !== 'network.tcping');
  const v014Rendered = renderBenchReport(
    v014Report,
    {
      vendor: 'GoMami',
      country: 'HK',
      location: '香港',
      geo: { city: '香港', latitude: 22.27832, longitude: 114.17469 },
      publishedAt: '2026-11-25',
      testedAt: '2026-11-25 18:06 CST',
    },
    { assetSlug: 'fixture-vps-v014' },
  );
  assert.deepEqual(v014Rendered.omittedSections, []);

  // Verify v0.1.5 objective omission: skipping network.tcping on v0.1.5 records 'TCP 延迟测试' in omittedSections
  const v015NoTcping = structuredClone(vpsReport);
  v015NoTcping.runs = v015NoTcping.runs.filter(
    (r) => r.id !== 'network.tcping',
  );
  const v015OmittedRendered = renderBenchReport(
    v015NoTcping,
    {
      vendor: 'GoMami',
      country: 'HK',
      location: '香港',
      geo: { city: '香港', latitude: 22.27832, longitude: 114.17469 },
      publishedAt: '2026-11-25',
      testedAt: '2026-11-25 18:06 CST',
    },
    { assetSlug: 'fixture-vps-v015-notcping' },
  );
  assert.deepEqual(v015OmittedRendered.omittedSections, ['TCP 延迟测试']);

  // Verify 6-column route headers, Netflix [Equinix Hong Kong], and TCP fragmentation note
  for (const secName of ['路由追踪', 'TCP 大包回程路由']) {
    const sec = parsed.sections.find((s) => s.title === secName);
    const tables = sec.blocks.filter((b) => b.type === 'table');
    assert(tables.length > 0);
    for (const tbl of tables) {
      assert.deepEqual(tbl.headers, [...STANDARD_ROUTE_HEADERS]);
    }
  }
  assert(rendered.mdx.includes('Netflix \\[Equinix Hong Kong\\]'));
  assert(
    rendered.mdx.includes(
      '在第 2 跳因需要分片停止，路由器最大允许 1460 字节。',
    ),
  );

  // Legacy 0.1.2 fallback check: reports without v0.1.4 IP/media fields keep 使用场景分类 & 4-col unlock table
  const legacyV012 = structuredClone(vpsReport);
  legacyV012.version = '0.1.2';
  const ipqV4 = legacyV012.runs.find((r) => r.id === 'ip.quality').output.ipv4;
  for (const k of [
    'city',
    'region',
    'timezone',
    'asn_usage',
    'company_usage',
    'dual_isp',
    'usage_sources',
  ]) {
    delete ipqV4[k];
  }
  for (const r of legacyV012.runs.find((x) => x.id === 'ip.media').output
    .results) {
    delete r.ipv4_unlock;
    delete r.ipv6_unlock;
  }
  const legacyRendered = renderBenchReport(
    legacyV012,
    {
      vendor: 'GoMami',
      country: 'HK',
      location: '香港',
      geo: { city: '香港', latitude: 22.27832, longitude: 114.17469 },
      publishedAt: '2026-11-25',
      testedAt: '2026-11-25 18:06 CST',
    },
    { assetSlug: 'fixture-vps-legacy' },
  );
  assert(
    legacyRendered.mdx.includes('| 使用场景分类 | 住宅宽带（Residential） |'),
  );
  assert(legacyRendered.mdx.includes('| 服务 | 状态 | 区域 | 检测备注 |'));

  // Low-memory VPS fallback: Geekbench OOM & fio TimedOut render transparent notes instead of silent omission
  const oomReport = structuredClone(vpsReport);
  oomReport.runs.find((r) => r.id === 'cpu.bench').output.geekbench = {
    status: 'failed',
    failure: 'OutOfMemory',
    partial: {
      memory: { Swapped: { need: 2147483648, available: 824840192, gib: 2 } },
      first_to_go: null,
      scores: null,
      uploads: [],
      swap_left: null,
    },
  };
  oomReport.runs.find((r) => r.id === 'disk.fio').output.tests[3] = {
    block_size: '1m',
    outcome: { Failed: { Tool: { TimedOut: { secs: 35, nanos: 0 } } } },
  };
  const oomRendered = renderBenchReport(
    oomReport,
    {
      vendor: 'VIAFACIL',
      country: 'AR',
      location: '阿根廷布宜诺斯艾利斯',
      geo: { city: '布宜诺斯艾利斯', latitude: -34.6037, longitude: -58.3816 },
      publishedAt: '2026-11-27',
      testedAt: '2026-11-27 01:19 CST',
    },
    { assetSlug: 'fixture-oom' },
  );
  assert(
    oomRendered.mdx.includes(
      '本轮因内存不足（OutOfMemory，工具已启用 2 GiB 临时 swap）未能完成跑分。',
    ),
  );
  assert(
    oomRendered.mdx.includes('| 1m | 超时（35 s） | — | 超时（35 s） | — |'),
  );

  // Route Unavailable/Failed & braces in diagnostics must produce MDX-safe inline code / escaped braces
  const unavReport = structuredClone(vpsReport);
  const trList = unavReport.runs.find((r) => r.id === 'network.trace').output
    .ipv4;
  trList[0].route = {
    Unavailable: {
      Unfetched:
        'download failed: error for url (https://redirector.googlevideo.com/report_mapping?di=no) {"code":403} on 198.51.100.42',
    },
  };
  trList[1].route = { Failed: 'Nothing' };
  const unavRendered = renderBenchReport(
    unavReport,
    {
      vendor: 'GoMami',
      country: 'HK',
      location: '香港',
      geo: { city: '香港', latitude: 22.27832, longitude: 114.17469 },
      publishedAt: '2026-11-25',
      testedAt: '2026-11-25 18:06 CST',
    },
    { assetSlug: 'fixture-unav' },
  );
  assert(
    unavRendered.mdx.includes(
      '目标不可用（无法拉取目标节点：`download failed: error for url (https://redirector.googlevideo.com/report_mapping?di=no) {"code":403} on 198.51.*.*`）。',
    ),
  );
  assert(unavRendered.mdx.includes('探测失败（无响应）。'));
  assert(!unavRendered.mdx.includes('198.51.100.42'));
});

test('Dedicated v0.1.4 fixture renders SMBIOS slots/EDAC/BMC, RAID array+passthrough, ZFS, SMART TB+CRC, multi-NIC Bond/PCIe, v0.1.4 IP/unlock, and TCP routes', async () => {
  const dedReport = await readJson(
    'tests/fixtures/bench/dedicated-v0.1.2.json',
  );
  const rendered = renderBenchReport(
    dedReport,
    {
      vendor: 'ExampleHost',
      country: 'JP',
      location: '东京',
      geo: { city: '东京', latitude: 35.6895, longitude: 139.6917 },
      publishedAt: '2026-11-25',
      testedAt: '2026-11-25 20:00 JST',
      affiliate: true,
      purchaseUrl: 'https://example.com/dedicated-offer',
      offer: {
        cpu: 'Intel Xeon E-2388G',
        memory: '64 GB DDR4 ECC RDIMM',
        disk: '1 TB NVMe + 2 TB HDD + 960 GB SSD',
        raid: 'MegaRAID SAS-3 3108（阵列卷 + HBA 直通）',
        port: '1 Gbps + 10 Gbps SFP+',
        traffic: '50 TB（出方向计算）',
        ip: '1 IPv4 + /64 IPv6',
        ipmi: '独立 ASPEED IPMI 2.0（含远程 KVM）',
        delivery: '付款后 2 小时内自动交付',
        monthly: '$129.00',
        setup: '$0',
      },
    },
    { assetSlug: 'fixture-dedicated' },
  );

  assert.equal(rendered.reviewType, 'dedicated');
  assert.deepEqual(rendered.omittedSections, []);
  assert(rendered.mdx.includes('## 买'));
  assert(rendered.mdx.includes('带外管理（IPMI / KVM）'));
  assert(
    rendered.mdx.includes('这是推广链接，通过该链接购买，本站可能获得佣金。'),
  );
  // Dedicated hardware: SMBIOS slots, downclocked MT/s, disabled DIMM warning, EDAC & BMC
  assert(
    rendered.mdx.includes('Supermicro SYS-510P-MR / Supermicro X12STH-SYS'),
  );
  assert(rendered.mdx.includes('EDAC 已纠正 CE 2 次，未纠正 UE 0 次'));
  assert(rendered.mdx.includes('ASPEED · 固件 01.04.12 · IPMI 2.0 · 接口 KCS'));
  assert(rendered.mdx.includes('### 内存插槽（SMBIOS）'));
  assert(rendered.mdx.includes('2933 / 3200 MT/s'));
  assert(rendered.mdx.includes('空槽'));
  assert(rendered.mdx.includes('已插未启用'));
  assert(rendered.mdx.includes('插槽 DIMMB2 检测到内存模块信息但处于未启用'));
  assert(rendered.mdx.includes('### NUMA 本地与跨节点访问'));

  // Dedicated storage: SSD/HDD medium, ZFS pool + test_directory, RAID array vs pass_through, SMART TB + CRC
  assert(rendered.mdx.includes('NVMe · SSD'));
  assert(rendered.mdx.includes('SCSI · HDD'));
  assert(rendered.mdx.includes('zfs（池 rpool，挂载 / · 测试目录'));
  assert(rendered.mdx.includes('关联设备：sda 阵列卷、sdb 直通盘'));
  assert(rendered.mdx.includes('4.85 TB'));
  assert(rendered.mdx.includes('重映射 0 / 待定 0 · CRC 3'));

  // Dedicated NICs: Bond, Down link, SR-IOV VF, and PCIe degradation warning
  assert(rendered.mdx.includes('Bond bond0 · 默认 IPv4 / IPv6'));
  assert(rendered.mdx.includes('未连接（Down）'));
  assert(rendered.mdx.includes('SR-IOV 2 VF'));
  assert(
    rendered.mdx.includes(
      '网卡 ens1f0 当前 PCIe 链路协商速率或通道数低于硬件规格上限',
    ),
  );

  // v0.1.4 IP location deduplication (Tokyo, Tokyo -> Tokyo) and IPv4 native vs IPv6 DNS unlock
  assert(rendered.mdx.includes('广播 IP（注册地 US，定位 JP）'));
  assert(rendered.mdx.includes('| 所在城市 | Tokyo |'));
  assert(rendered.mdx.includes('| 时区 | Asia/Tokyo |'));
  assert(rendered.mdx.includes('| ASN 类型 | 数据中心（Hosting） |'));
  assert(rendered.mdx.includes('| 机构类型 | 商业网络（Business） |'));
  assert(rendered.mdx.includes('| YouTube Premium | 可用 | JP | 原生 | — |'));
  assert(rendered.mdx.includes('| YouTube Premium | 可用 | JP | DNS | — |'));
  assert(rendered.mdx.includes('2001:0db8:…'));

  const parsed = parseReadableReview(
    rendered.mdx,
    rendered.frontmatter,
    'fixture-dedicated',
    'fixture-dedicated.mdx',
  );
  const titles = parsed.sections.map((s) => s.title);
  for (const required of STANDARD_DEDICATED_SECTIONS) {
    assert(titles.includes(required), `Missing section: ${required}`);
  }

  // Objective omission: if disk.health was skipped on a dedicated server, omittedSections records 'disk-health'
  const withoutSmart = structuredClone(dedReport);
  const dhRun = withoutSmart.runs.find((r) => r.id === 'disk.health');
  dhRun.status = 'skipped';
  dhRun.output = null;
  const renderedNoSmart = renderBenchReport(
    withoutSmart,
    {
      vendor: 'ExampleHost',
      country: 'JP',
      location: '东京',
      geo: { city: '东京', latitude: 35.6895, longitude: 139.6917 },
      publishedAt: '2026-11-25',
      testedAt: '2026-11-25 20:00 JST',
    },
    { assetSlug: 'fixture-dedicated-nosmart' },
  );
  assert.deepEqual(renderedNoSmart.omittedSections, ['disk-health']);
});

test('Unconsumed completed plugin or CPU suite fails loudly instead of silently dropping data', async () => {
  const base = await readJson('tests/fixtures/bench/vps-v0.1.2.json');
  const meta = {
    vendor: 'GoMami',
    country: 'HK',
    location: '香港',
    geo: { city: '香港', latitude: 22.27832, longitude: 114.17469 },
    publishedAt: '2026-11-25',
    testedAt: '2026-11-25',
  };

  const withUnknownPlugin = structuredClone(base);
  withUnknownPlugin.runs.push({
    id: 'gpu.cuda',
    group: 'gpu',
    title: 'CUDA Benchmark',
    status: 'completed',
    status_text: 'done',
    reason: null,
    started_seconds: 300,
    elapsed_seconds: 10,
    output: { gflops: 9999 },
  });
  assert.throws(
    () => renderBenchReport(withUnknownPlugin, meta, { assetSlug: 'x' }),
    /Unhandled benchmark plugin "gpu\.cuda"/,
  );

  const withUnknownCpuSuite = structuredClone(base);
  const cpuRun = withUnknownCpuSuite.runs.find((r) => r.id === 'cpu.bench');
  cpuRun.output.superpi = { status: 'done', output: { seconds: 8.5 } };
  assert.throws(
    () => renderBenchReport(withUnknownCpuSuite, meta, { assetSlug: 'x' }),
    /Unhandled CPU benchmark suite "superpi"/,
  );
});

test('SVG sanitizer and IP mask helpers block unsafe constructs', () => {
  assert.equal(maskIpAddress('103.73.220.19'), '103.73.*.*');
  assert.equal(maskIpAddress('2400:cb00:2048:1::c629:d7a2'), '2400:cb00:…');
  assert.equal(maskCidrPrefix('103.73.220.0/22'), '103.73.*.*/22');
  assert.equal(maskCidrPrefix('2400:cb00::/32'), '2400:cb00:…/32');
  assert.equal(maskSocketEndpoint('198.51.100.42:54321'), '198.51.*.*:54321');
  assert.equal(maskSocketEndpoint('198.51.*.*:54321'), '198.51.*.*:54321');
  assert.equal(
    maskSocketEndpoint('[2001:db8::1]:54321'),
    '[2001:0db8:…]:54321',
  );

  for (const unsafeSvg of [
    '<svg><script>alert(1)</script></svg>',
    '<svg onclick="alert(1)"></svg>',
    '<svg><rect fill="url(https://evil.example/x)"/></svg>',
    '<!DOCTYPE svg><svg></svg>',
    '<svg><g><rect/></svg>',
  ]) {
    assert.throws(() => sanitizeBgpSvg(unsafeSvg));
  }
});

test('CLI review:import writes Prettier-clean MDX + BGP SVG and guards against accidental overwrite', async () => {
  const tempDir = await mkdtemp(join(tmpdir(), 'lowendaff-bench-cli-'));
  try {
    const outMdx = join(tempDir, 'cli-test.mdx');
    const assetsDir = join(tempDir, 'assets');
    const metaPath = join(tempDir, 'editorial.json');
    await writeFile(
      metaPath,
      JSON.stringify({
        vendor: 'GoMami',
        country: 'HK',
        location: '香港',
        geo: { city: '香港', latitude: 22.27832, longitude: 114.17469 },
        publishedAt: '2026-11-25',
        testedAt: '2026-11-25 18:06 CST',
      }),
    );

    const stdout = execFileSync(
      process.execPath,
      [
        'scripts/import-bench-report.mjs',
        '--report',
        'tests/fixtures/bench/vps-v0.1.2.json',
        '--meta',
        metaPath,
        '--out',
        outMdx,
        '--assets-dir',
        assetsDir,
      ],
      { cwd: root, encoding: 'utf8' },
    );
    const receipt = JSON.parse(stdout);
    assert.equal(receipt.draft, true);
    assert.equal(receipt.benchVersion, '0.1.5');
    assert.deepEqual(receipt.assets, ['/archive-assets/cli-test/bgp-ipv4.svg']);

    const mdxContent = await readFile(outMdx, 'utf8');
    const prettierConfig = (await prettier.resolveConfig(outMdx)) ?? {};
    assert.equal(
      await prettier.check(mdxContent, { ...prettierConfig, filepath: outMdx }),
      true,
      'Generated MDX must pass Prettier check out of the box',
    );
    const svgContent = await readFile(join(assetsDir, 'bgp-ipv4.svg'), 'utf8');
    assert(svgContent.startsWith("<?xml version='1.0' encoding='utf-8'?>"));

    // Second run without --overwrite must refuse to clobber existing file
    assert.throws(() =>
      execFileSync(
        process.execPath,
        [
          'scripts/import-bench-report.mjs',
          '--report',
          'tests/fixtures/bench/vps-v0.1.2.json',
          '--meta',
          metaPath,
          '--out',
          outMdx,
        ],
        { cwd: root, stdio: 'pipe' },
      ),
    );
  } finally {
    await rm(tempDir, { recursive: true, force: true });
  }
});

test('renderBenchReport generates bilingual en frontmatter and buyMarkdown/verdictMarkdown when editorial.en is provided', async () => {
  const report = await readJson('tests/fixtures/bench/vps-v0.1.2.json');
  const rendered = renderBenchReport(
    report,
    {
      vendor: 'FixtureCloud',
      country: 'NL',
      location: '荷兰 · 阿姆斯特丹',
      geo: { city: '阿姆斯特丹', latitude: 52.3676, longitude: 4.9041 },
      publishedAt: '2026-11-29',
      testedAt: '2026-11-25 18:06 CST',
      affiliate: true,
      purchaseUrl: 'https://example.com/order',
      plans: [
        {
          name: 'ams.mini',
          cpu: '1x vCPU',
          memory: '1 GB',
          disk: '10 GB SSD',
          traffic: '1000GB@2.5Gbps',
          price: '$6.50 / 月',
          url: 'https://example.com/order',
        },
      ],
      verdictParagraphs: ['荷兰 CN2 GIA 三网回程稳定。'],
      en: {
        title: 'FixtureCloud Amsterdam VPS Benchmark Review',
        location: 'Amsterdam, Netherlands',
        city: 'Amsterdam',
        tags: ['KVM', 'CN2 GIA'],
        price: '$6.50/mo',
        plans: [
          {
            name: 'ams.mini',
            cpu: '1x vCPU',
            memory: '1 GB',
            disk: '10 GB SSD',
            traffic: '1000GB@2.5Gbps',
            price: '$6.50/mo',
            url: 'https://example.com/order',
          },
        ],
        verdict: 'Clean CN2 GIA return paths from Amsterdam.',
        verdictParagraphs: [
          'Stable CN2 GIA / 9929 / CMIN2 return paths across Mainland China.',
        ],
      },
    },
    { assetSlug: 'fixture-nl' },
  );

  assert.equal(
    rendered.frontmatter.en.permalink,
    '/en/reviews/fixturecloud-amsterdam-vps-benchmark-review-20261125/',
  );
  assert.match(rendered.frontmatter.en.buyMarkdown, /1000GB @ 2\.5Gbps/);
  assert.match(rendered.frontmatter.en.buyMarkdown, /\[Order Now\]/);
  assert.match(rendered.frontmatter.en.buyMarkdown, /Affiliate disclosure:/);
  const { parsePost } = await import('./review-url-files.mjs');
  const parsedPost = parsePost(rendered.mdx, 'fixture-nl.mdx');
  assert.equal(
    parsedPost.data.en.permalink,
    '/en/reviews/fixturecloud-amsterdam-vps-benchmark-review-20261125/',
  );
});

test('v0.1.7 ip.quality geolocation observations validate against schemas and derive votes, origin, and provider table', async () => {
  const [reportSchema, vpsSchema, base] = await Promise.all([
    readJson('schemas/bench/lowendaff-bench-report.schema.json'),
    readJson('schemas/bench/lowendaff-bench-vps.schema.json'),
    readJson('tests/fixtures/bench/vps-v0.1.2.json'),
  ]);
  const v017 = structuredClone(base);
  v017.version = '0.1.7';
  const ipqRun = v017.runs.find((r) => r.id === 'ip.quality');
  ipqRun.output.ipv4 = {
    address: '23.190.*.*',
    asn: 22357,
    org: 'Secure Shores Data Center',
    hostname: null,
    rir: 'ARIN',
    registered_country: 'BS',
    geolocation: [
      {
        source: 'IPinfo',
        country: 'BS',
        city: 'Nassau',
        region: 'New Providence',
        timezone: 'America/Nassau',
        issue: null,
      },
      {
        source: 'Cloudflare',
        country: 'BS',
        city: null,
        region: null,
        timezone: null,
        issue: null,
      },
      {
        source: 'DB-IP',
        country: null,
        city: null,
        region: null,
        timezone: null,
        issue: 'TimedOut',
      },
    ],
    usage: null,
    asn_usage: null,
    company_usage: null,
    dual_isp: null,
    usage_sources: [],
    scores: [
      ['Scamalytics', { Numeric: { score: 0, max: 100, level: 'Low' } }],
    ],
    factors: [{ factor: 'Proxy', checked: 2, flagged_by: [] }],
    dnsbl: { checked: 19, refused: 5, listed: [] },
    mail: [],
    notes: [],
  };
  assert.deepEqual(validateJsonSchema(v017, reportSchema), []);
  assert.deepEqual(validateJsonSchema(v017, vpsSchema), []);

  const nativeRendered = renderBenchReport(
    v017,
    {
      vendor: 'Secure Shore Cloud',
      country: 'BS',
      location: '巴哈马拿骚',
      geo: { city: '拿骚', latitude: 25.048, longitude: -77.3554 },
      publishedAt: '2026-12-01',
      testedAt: '2026-12-01 22:50 CST',
    },
    { assetSlug: 'fixture-bs' },
  );
  assert(
    nativeRendered.mdx.includes('| 注册国家 / GeoIP 投票 | BS / BS（2/2） |'),
  );
  assert(nativeRendered.mdx.includes('| 原生 / 广播判定 | 原生 IP（BS） |'));
  assert(nativeRendered.mdx.includes('| 所在城市 | Nassau, New Providence |'));
  assert(nativeRendered.mdx.includes('| 时区 | America/Nassau |'));
  assert(nativeRendered.mdx.includes('### 地理位置数据源'));
  assert(nativeRendered.mdx.includes('| DB-IP | 超时 | — | — |'));

  const broadcastRendered = renderBenchReport(
    v017,
    {
      vendor: 'Secure Shore Cloud',
      country: 'US',
      location: '美国迈阿密',
      geo: { city: '迈阿密', latitude: 25.7617, longitude: -80.1918 },
      publishedAt: '2026-12-01',
      testedAt: '2026-12-01 22:50 CST',
    },
    { assetSlug: 'fixture-bs-us' },
  );
  assert(
    broadcastRendered.mdx.includes(
      '| 原生 / 广播判定 | 广播 IP（注册地 BS，定位 US） |',
    ),
  );
});

test('Leased-line VPS import generates bilingual spec tables, omits TCP return routes, and blocks IP leaks', async () => {
  const base = await readJson('tests/fixtures/bench/vps-v0.1.2.json');
  const llReport = structuredClone(base);
  llReport.version = '0.1.9';

  // Simulate `--skip network.taier --tcping-groups global --trace-groups services,international --no-trace-tcp`
  const taierRun = llReport.runs.find((r) => r.id === 'network.taier');
  if (taierRun) {
    taierRun.status = 'skipped';
    taierRun.output = null;
  }
  const tcpingRun = llReport.runs.find((r) => r.id === 'network.tcping');
  if (tcpingRun?.output) {
    tcpingRun.output.settings = {
      ...(tcpingRun.output.settings ?? {}),
      groups: ['global'],
    };
    tcpingRun.output.targets = (tcpingRun.output.targets ?? []).filter(
      (item) => item.group === 'global',
    );
  }
  const traceRun = llReport.runs.find((r) => r.id === 'network.trace');
  if (traceRun?.output) {
    traceRun.output.ipv4 = (traceRun.output.ipv4 ?? [])
      .filter((item) => item.target?.Listed?.group !== 'China')
      .map((item) => ({ ...item, tcp: null }));
    traceRun.output.ipv6 = (traceRun.output.ipv6 ?? [])
      .filter((item) => item.target?.Listed?.group !== 'China')
      .map((item) => ({ ...item, tcp: null }));
  }

  const baseMeta = {
    vendor: 'Mkcloud',
    country: 'HK',
    location: '广港 IX · 香港出口',
    geo: { city: '香港', latitude: 22.27832, longitude: 114.17469 },
    publishedAt: '2026-12-23',
    testedAt: '2026-12-23 20:00 CST',
    plans: [
      {
        name: 'GZ-HK IX Lite',
        cpu: '2 vCPU',
        memory: '2 GB',
        disk: '20 GB SSD',
        traffic: '500 GB @ 200 Mbps',
        price: '¥99.00 / 月',
        url: 'https://example.com/order',
      },
    ],
    leasedLine: {
      kind: 'ix',
      access: 'cloud-front',
      entryCity: '广州',
      exitCity: '香港',
      internalRttMs: 2.1,
      frontProviders: ['阿里云', '腾讯云', '华为云'],
      accessNote: '仅限云厂国内 BGP 连入',
      ipDelivery: '双端独享 IPv4',
      kycRequired: true,
      exitOutboundOnly: true,
    },
    en: {
      location: 'Guangzhou → Hong Kong IX (Hong Kong Exit)',
      city: 'Hong Kong',
      tags: ['KVM', 'IX', 'Leased Line'],
      plans: [
        {
          name: 'GZ-HK IX Lite',
          cpu: '2 vCPU',
          memory: '2 GB',
          disk: '20 GB SSD',
          traffic: '500 GB @ 200 Mbps',
          price: '¥99.00 / mo',
          url: 'https://example.com/order',
        },
      ],
      leasedLine: {
        accessNote: 'Whitelisted domestic cloud BGP only',
        ipDelivery: 'Dedicated entry + exit IPv4',
      },
    },
  };

  const rendered = renderBenchReport(llReport, baseMeta, {
    assetSlug: 'fixture-mkcloud-ix',
  });
  assert.deepEqual(rendered.omittedSections, ['TCP 大包回程路由']);
  assert(rendered.mdx.includes('### 专线接入与限制说明'));
  assert(rendered.mdx.includes('| 专线类别与方向 | 广州 → 香港 · IX |'));
  assert(
    rendered.mdx.includes(
      '需云厂商前置（阿里云 / 腾讯云 / 华为云）· 仅限云厂国内 BGP 连入',
    ),
  );
  assert(rendered.mdx.includes('| 实测端内延迟 | 2.1 ms |'));
  assert(rendered.mdx.includes('海外出口只出不进'));
  assert(
    String(rendered.frontmatter.en?.buyMarkdown ?? '').includes(
      '### Leased-Line Ingress & Restrictions',
    ),
  );
  assert(
    String(rendered.frontmatter.en?.buyMarkdown ?? '').includes(
      'Cloud Front-End (Alibaba Cloud / Tencent Cloud / Huawei Cloud)',
    ),
  );
  assert(!rendered.mdx.includes('### 中国境内目标'));
  assert(!rendered.mdx.includes('[object Object]'));
  assert(
    rendered.mdx.includes(
      "  leasedLine:\n    accessNote: 'Whitelisted domestic cloud BGP only'\n    ipDelivery: 'Dedicated entry + exit IPv4'",
    ),
  );

  // Negative 1: cloud-front without frontProviders must fail
  assert.throws(
    () =>
      renderBenchReport(
        llReport,
        {
          ...baseMeta,
          leasedLine: {
            ...baseMeta.leasedLine,
            frontProviders: [],
          },
        },
        { assetSlug: 'fixture-mkcloud-bad-providers' },
      ),
    /frontProviders/,
  );

  // Negative 2: raw IPv4, masked IPv4, and IPv6 literals inside leasedLine must fail
  for (const leakedNote of [
    '入口 120.79.18.22 直连',
    '入口段 120.79.*.* 绑定白名单',
    '入口 240e:978:1200::1 直连',
  ]) {
    assert.throws(
      () =>
        renderBenchReport(
          llReport,
          {
            ...baseMeta,
            leasedLine: {
              ...baseMeta.leasedLine,
              accessNote: leakedNote,
            },
          },
          { assetSlug: 'fixture-mkcloud-ip-leak' },
        ),
      /IPv4 or IPv6 address literals/,
    );
  }

  // Negative 3: dedicated report with leasedLine must fail
  const dedReport = await readJson(
    'tests/fixtures/bench/dedicated-v0.1.2.json',
  );
  assert.throws(
    () =>
      renderBenchReport(
        dedReport,
        {
          ...baseMeta,
          reviewType: 'dedicated',
        },
        { assetSlug: 'fixture-ded-leased-line' },
      ),
    /leasedLine is only supported on VPS reviews/,
  );
});

test('Post-v0.1.9 capabilities (TCP buffers, RFC 5780 NAT, BGP ecosystem/IXPs, bidirectional iperf3 retransmits, 10 mail providers, AI & Web unlock) validate, render, and localize with zero CJK residue', async () => {
  const [reportSchema, vpsSchema, dedicatedSchema, baseVps, baseDed] =
    await Promise.all([
      readJson('schemas/bench/lowendaff-bench-report.schema.json'),
      readJson('schemas/bench/lowendaff-bench-vps.schema.json'),
      readJson('schemas/bench/lowendaff-bench-dedicated.schema.json'),
      readJson('tests/fixtures/bench/vps-v0.1.2.json'),
      readJson('tests/fixtures/bench/dedicated-v0.1.2.json'),
    ]);
  const { localizeReviewForEn } = await import('../src/lib/review-i18n.ts');
  const { reviewModel } = await import('../src/lib/review-model.ts');
  const { buildVendorHubSummary } =
    await import('../src/lib/vendor-hub-summary.ts');
  const { buildPort25VpsHub } = await import('../src/lib/feature-hubs.ts');

  const postV019 = structuredClone(baseVps);
  // Pre-release main builds still emit version "0.1.9"; capability detection must not gate on >= 0.1.10
  postV019.version = '0.1.9';
  postV019.system.os.data.tcp_rmem = {
    min_bytes: 4096,
    default_bytes: 131072,
    max_bytes: 67108864,
  };
  postV019.system.os.data.tcp_wmem = {
    min_bytes: 4096,
    default_bytes: 16384,
    max_bytes: 67108864,
  };

  // Add RFC 5780 STUN NAT discovery with unmasked local & mapped endpoints (show_ip=true check)
  postV019.runs.push({
    id: 'network.nat',
    group: 'network',
    title: 'NAT behavior',
    status: 'completed',
    status_text: 'done',
    reason: null,
    started_seconds: 18,
    elapsed_seconds: 1.2,
    output: {
      settings: { timeout_ms: 500, retries: 2, custom_endpoints: false },
      nat_type: 'full_cone',
      mapping: 'endpoint_independent',
      filtering: 'endpoint_independent',
      port_preservation: 'preserved',
      hairpin: 'supported',
      server: 'stun.cloudflare.com:3478',
      local_addr: '10.0.0.5:48219',
      mapped_addr: '198.51.100.42:48219',
      rtt_micros: 1840,
    },
  });

  // Enrich network.bgp with Tier-1 reachability & PeeringDB IXP roster (dual-stack same ASN 36002 must deduplicate)
  const bgpRun = postV019.runs.find((r) => r.id === 'network.bgp');
  bgpRun.output.ipv4.tier1 = { direct: [2914, 6939], transit: [3356, 1299] };
  bgpRun.output.ipv6 = {
    ...structuredClone(bgpRun.output.ipv4),
    address: '2001:db8::42',
    prefix: '2001:db8::/48',
    svg: null,
    tier1: { direct: [6939], transit: [174] },
  };
  bgpRun.output.asn_profiles = {
    36002: {
      neighbours: { upstreams: 3, peers: 48, downstreams: 12, total: 63 },
      peeringdb: {
        status: 'registered',
        network_type: 'NSP',
        facilities: 4,
        ixps: [
          { name: 'HKIX', speed_mbps: 100000, ipv4: true, ipv6: true },
          {
            name: 'Equinix Hong Kong',
            speed_mbps: 10000,
            ipv4: true,
            ipv6: false,
          },
          { name: 'BBIX Hong Kong', speed_mbps: 0, ipv4: false, ipv6: true },
        ],
      },
    },
  };

  // Enrich network.iperf3 with download retransmits
  const iperfRun = postV019.runs.find((r) => r.id === 'network.iperf3');
  for (const row of iperfRun.output.ipv4) {
    if (row.download?.Measured) {
      row.download.Measured.retransmits = 7;
    }
  }

  // Enrich ip.quality with 10 mail providers (+ Mail.ru deliverable, + GMX rejected)
  const ipqRun = postV019.runs.find((r) => r.id === 'ip.quality');
  ipqRun.output.ipv4.mail = [
    { id: 'gmail', name: 'Gmail', status: { Deliverable: 220 } },
    { id: 'outlook', name: 'Outlook', status: { Deliverable: 220 } },
    { id: 'yahoo', name: 'Yahoo', status: { Deliverable: 220 } },
    { id: 'icloud', name: 'iCloud', status: { Deliverable: 220 } },
    { id: 'proton', name: 'Proton Mail', status: { Deliverable: 220 } },
    { id: 'fastmail', name: 'Fastmail', status: { Deliverable: 220 } },
    { id: 'qq', name: 'QQ Mail', status: { Deliverable: 220 } },
    { id: 'netease', name: '163 Mail', status: 'Blocked' },
    { id: 'mailru', name: 'Mail.ru', status: { Deliverable: 220 } },
    { id: 'gmx', name: 'GMX', status: { Rejected: 554 } },
  ];

  // Enrich ip.media with ai & web groups, WebOnly, Idc, Captcha, EditBlocked, and iQIYI
  const mediaRun = postV019.runs.find((r) => r.id === 'ip.media');
  mediaRun.output.settings.groups = ['global', 'asia', 'ai', 'web'];
  mediaRun.output.results = [
    {
      id: 'netflix',
      name: 'Netflix',
      group: 'global',
      ipv4: { Yes: { region: 'HK' } },
      ipv6: null,
      ipv4_unlock: 'native',
    },
    {
      id: 'disney',
      name: 'Disney+',
      group: 'global',
      ipv4: { Yes: { region: 'HK' } },
      ipv6: null,
      ipv4_unlock: 'native',
    },
    {
      id: 'tiktok',
      name: 'TikTok',
      group: 'global',
      ipv4: { Idc: { region: 'US' } },
      ipv6: null,
      ipv4_unlock: 'native',
    },
    {
      id: 'iqiyi',
      name: 'iQIYI',
      group: 'asia',
      ipv4: { Yes: { region: 'HK' } },
      ipv6: null,
      ipv4_unlock: 'native',
    },
    {
      id: 'openai',
      name: 'ChatGPT',
      group: 'ai',
      ipv4: { WebOnly: { region: 'HK' } },
      ipv6: null,
      ipv4_unlock: 'native',
    },
    {
      id: 'claude',
      name: 'Claude',
      group: 'ai',
      ipv4: { Yes: { region: 'HK' } },
      ipv6: null,
      ipv4_unlock: 'native',
    },
    {
      id: 'gemini',
      name: 'Google Gemini',
      group: 'ai',
      ipv4: { Yes: { region: 'HK' } },
      ipv6: null,
      ipv4_unlock: 'native',
    },
    {
      id: 'grok',
      name: 'Grok',
      group: 'ai',
      ipv4: { AppOnly: { region: 'US' } },
      ipv6: null,
      ipv4_unlock: 'dns',
    },
    {
      id: 'meta',
      name: 'Meta AI',
      group: 'ai',
      ipv4: { Yes: { region: 'HK' } },
      ipv6: null,
      ipv4_unlock: 'native',
    },
    {
      id: 'google',
      name: 'Google Search',
      group: 'web',
      ipv4: { No: { restriction: 'Captcha' } },
      ipv6: null,
    },
    {
      id: 'reddit',
      name: 'Reddit',
      group: 'web',
      ipv4: 'BlockedWaf',
      ipv6: null,
    },
    {
      id: 'wikipedia',
      name: 'Wikipedia',
      group: 'web',
      ipv4: { No: { restriction: 'EditBlocked' } },
      ipv6: null,
    },
  ];

  // Normalize synthetic v0.1.2 mock trace hop labels to real NextTrace --lang en strings
  const traceRun = postV019.runs.find((r) => r.id === 'network.trace');
  for (const item of traceRun.output.ipv4) {
    for (const hop of item.route?.Traced?.hops ?? []) {
      for (const ans of hop.answers ?? []) {
        if (ans.place === '中国 香港') ans.place = 'Hong Kong, China';
        if (ans.place === '中国 北京') ans.place = 'Beijing, China';
        if (ans.place === '中国 广东 广州')
          ans.place = 'Guangzhou, Guangdong, China';
        if (ans.network === '中国电信 CN2') ans.network = '中国电信/CN2';
      }
    }
    for (const hop of item.tcp?.route?.Traced?.hops ?? []) {
      for (const ans of hop.answers ?? []) {
        if (ans.place === '中国 香港') ans.place = 'Hong Kong, China';
        if (ans.place === '中国 广东 广州')
          ans.place = 'Guangzhou, Guangdong, China';
      }
    }
  }

  assert.deepEqual(validateJsonSchema(postV019, reportSchema), []);
  assert.deepEqual(validateJsonSchema(postV019, vpsSchema), []);

  const meta = {
    vendor: 'GoMami',
    country: 'HK',
    location: '香港',
    geo: { city: '香港', latitude: 22.27832, longitude: 114.17469 },
    publishedAt: '2026-12-31',
    testedAt: '2026-12-31 20:00 CST',
  };
  const rendered = renderBenchReport(postV019, meta, {
    assetSlug: 'fixture-post-v019',
  });
  assert.deepEqual(rendered.omittedSections, []);

  // Verify TCP buffers, NAT masking (preserving port), deduplicated BGP ecosystem & IXPs, bidirectional retransmits, 10 mail providers, AI & Web groups
  assert(
    rendered.mdx.includes(
      '| TCP 接收缓冲区（min / default / max） | 4 KiB / 128 KiB / 64 MiB |',
    ),
  );
  assert(
    rendered.mdx.includes(
      '| TCP 发送缓冲区（min / default / max） | 4 KiB / 16 KiB / 64 MiB |',
    ),
  );
  assert(rendered.mdx.includes('### NAT 行为探测（RFC 5780 STUN）'));
  assert(
    rendered.mdx.includes('| NAT 拓扑类型 | 全锥形 NAT（Full Cone / NAT 1） |'),
  );
  assert(
    rendered.mdx.includes(
      '| 本机 / 映射端点（脱敏） | 10.0.\\*.\\*:48219 → 198.51.\\*.\\*:48219 |',
    ),
  );
  assert(!rendered.mdx.includes('10.0.0.5'));
  assert(!rendered.mdx.includes('198.51.100.42'));
  assert.equal(
    (rendered.mdx.match(/### BGP 互联生态与 IXP 交换中心（AS36002）/g) ?? [])
      .length,
    1,
    'Dual-stack identical origin ASN must render a single deduplicated ecosystem subsection',
  );
  assert(
    rendered.mdx.includes(
      '| BGP 互联邻居规模 | 共 63 个（上游 3 / 对等 48 / 下游 12） |',
    ),
  );
  assert(rendered.mdx.includes('| HKIX | 100 Gbps | IPv4 + IPv6 |'));
  assert(rendered.mdx.includes('| Equinix Hong Kong | 10 Gbps | 仅 IPv4 |'));
  assert(rendered.mdx.includes('| BBIX Hong Kong | 未公开 | 仅 IPv6 |'));
  assert(rendered.mdx.includes('| 重传（上行 / 下行） |'));
  assert(rendered.mdx.includes('/ 7 |'));
  assert(rendered.mdx.includes('| Mail.ru | 可达（SMTP 220） |'));
  assert(rendered.mdx.includes('| GMX | 远端拒绝（SMTP 554） |'));
  assert(rendered.mdx.includes('#### AI 服务'));
  assert(rendered.mdx.includes('#### 搜索与社区'));
  assert(rendered.mdx.includes('| iQIYI | 可用 | HK | 原生 | — |'));
  assert(rendered.mdx.includes('| ChatGPT | 仅网页端 | HK | 原生 | — |'));
  assert(rendered.mdx.includes('| Grok | 仅客户端 | US | DNS | — |'));
  assert(rendered.mdx.includes('| TikTok | 可用（IDC） | US | 原生 | — |'));
  assert(
    rendered.mdx.includes('| Google Search | 不支持 | — | — | 触发人机验证 |'),
  );
  assert(
    rendered.mdx.includes(
      '| Wikipedia | 只读可用 | — | — | IP 段禁止匿名编辑 |',
    ),
  );

  // Parse, translate to English, verify dynamic unlock tabs & zero CJK characters
  const parsed = parseReadableReview(
    rendered.mdx,
    rendered.frontmatter,
    'fixture-post-v019',
    'fixture-post-v019.mdx',
  );
  const localized = localizeReviewForEn(parsed, {
    en: {
      verdictMarkdown: 'Clean post-v0.1.9 benchmark test.',
    },
  });
  const enModel = reviewModel(localized, 'en');
  assert.deepEqual(
    enModel.unlock.map((u) => u.label),
    ['Global', 'Asia-Pacific', 'AI Services', 'Search & Community'],
  );

  const hasCjk = (s) => /[\p{Script=Han}，。、；：（）]/u.test(s);
  for (const sec of localized.sections) {
    assert.equal(hasCjk(sec.title), false, `EN section CJK leak: ${sec.title}`);
    for (const b of sec.blocks) {
      if (b.type === 'heading') {
        assert.equal(hasCjk(b.text), false, `EN heading CJK leak: ${b.text}`);
      } else if (b.type === 'paragraph' || b.type === 'quote') {
        assert.equal(hasCjk(b.html), false, `EN paragraph CJK leak: ${b.html}`);
      } else if (b.type === 'table') {
        for (const h of b.headings ?? [])
          assert.equal(hasCjk(h), false, `EN th-group CJK leak: ${h}`);
        for (const h of b.headers ?? [])
          assert.equal(hasCjk(h), false, `EN header CJK leak: ${h}`);
        for (const row of b.rows ?? []) {
          for (const cell of row)
            assert.equal(hasCjk(cell), false, `EN cell CJK leak: ${cell}`);
        }
      }
    }
  }

  // Verify hub summaries extract optional ChatGPT pill & 10-provider port-25 chips with zero CJK in EN tooltips
  const syntheticPost = {
    id: 'fixture-post-v019',
    data: {
      ...rendered.frontmatter,
      draft: false,
      kind: 'review',
      review: parsed,
    },
  };
  const vendorHubEn = buildVendorHubSummary('GoMami', [syntheticPost], 'en');
  assert.deepEqual(vendorHubEn.rows[0]?.chatgpt, {
    status: 'partial',
    region: 'HK',
    method: '原生',
    label: 'Web HK',
  });
  const port25HubEn = buildPort25VpsHub([syntheticPost], 'en');
  const p25Row = port25HubEn.caveatOpenRows[0];
  assert.equal(p25Row?.providers.length, 10);
  assert.deepEqual(
    p25Row?.providers.map((p) => [p.shortName, p.state]),
    [
      ['Gmail', 'open'],
      ['Outlook', 'open'],
      ['Yahoo', 'open'],
      ['iCloud', 'open'],
      ['Proton', 'open'],
      ['Fastmail', 'open'],
      ['QQ', 'open'],
      ['163', 'blocked'],
      ['Mail.ru', 'open'],
      ['GMX', 'rejected'],
    ],
  );
  for (const p of p25Row?.providers ?? []) {
    assert.equal(
      hasCjk(p.tooltip),
      false,
      `EN mail chip tooltip CJK leak: ${p.tooltip}`,
    );
  }

  // Also test Dedicated schema with UdpBlocked + Hairpin::unknown & PeeringDB not_registered, and skipped NAT without omittedSections
  const dedPostV019 = structuredClone(baseDed);
  dedPostV019.system.os.data.tcp_rmem = {
    min_bytes: 4096,
    default_bytes: 131072,
    max_bytes: 16777216,
  };
  dedPostV019.runs.push({
    id: 'network.nat',
    group: 'network',
    title: 'NAT behavior',
    status: 'completed',
    status_text: 'done',
    reason: null,
    started_seconds: 12,
    elapsed_seconds: 2.0,
    output: {
      settings: { timeout_ms: 500, retries: 2, custom_endpoints: false },
      nat_type: 'udp_blocked',
      mapping: 'unknown',
      filtering: 'unknown',
      port_preservation: 'unknown',
      hairpin: 'unknown',
      server: null,
      local_addr: null,
      mapped_addr: null,
      rtt_micros: null,
    },
  });
  const dedBgpExisting = dedPostV019.runs.find((r) => r.id === 'network.bgp');
  if (dedBgpExisting?.output) {
    dedBgpExisting.output.asn_profiles = {
      2914: {
        neighbours: null,
        peeringdb: { status: 'not_registered' },
      },
    };
  } else {
    const clonedBgp = structuredClone(bgpRun);
    clonedBgp.output.asn_profiles = {
      36002: {
        neighbours: null,
        peeringdb: { status: 'not_registered' },
      },
    };
    dedPostV019.runs = dedPostV019.runs.filter((r) => r.id !== 'network.bgp');
    dedPostV019.runs.push(clonedBgp);
  }
  assert.deepEqual(validateJsonSchema(dedPostV019, reportSchema), []);
  assert.deepEqual(validateJsonSchema(dedPostV019, dedicatedSchema), []);
  const dedRendered = renderBenchReport(
    dedPostV019,
    {
      vendor: 'ExampleHost',
      country: 'JP',
      location: '东京',
      geo: { city: '东京', latitude: 35.6895, longitude: 139.6917 },
      publishedAt: '2026-12-31',
      testedAt: '2026-12-31 21:00 JST',
    },
    { assetSlug: 'fixture-ded-post-v019' },
  );
  assert(
    dedRendered.mdx.includes('| NAT 拓扑类型 | UDP 被阻断（UDP Blocked） |'),
  );
  assert(dedRendered.mdx.includes('| NAT 回流（Hairpin） | 未知 |'));
  assert(dedRendered.mdx.includes('| PeeringDB 档案 | 未在 PeeringDB 登记 |'));
});
