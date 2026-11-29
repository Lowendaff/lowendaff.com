# LowEndAFF (`lowendaff_ui`)

[LowEndAFF](https://lowendaff.com/) 的静态站点源码仓库，基于 **Astro 7**、**Content Collections**、**MDX**、**Tailwind CSS v4** 与 **ECharts 6** 构建，专注全球 **VPS / 云主机**与**物理独立服务器**硬件跑分、IP 质量、流媒体解锁、三网带宽/延迟及回程路由测试手记。

全站采用 Notion 暖纸 / 深墨编辑室视觉系统（详见 [`DESIGN.md`](DESIGN.md) 与 [`PRODUCT.md`](PRODUCT.md)），所有测评、五处广告位与赞助商均由纯静态集合驱动；`main` 分支通过 GitHub Actions 构建静态产物，经签名 Webhook 自动原子发布至 1Panel / OpenResty。

---

## 核心特性与站点路由

| 路由                                                                             | 说明                                                                                                                                                                                                                                                                                                                               |
| -------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `/`、`/vps/`、`/dedicated/`                                                      | 测评主列表（每页 20 条），支持「全部 / VPS / 独立服务器」视角切换、**按商家去重随机置顶**（同一商家多篇 `pinned: true` 每次随机抽取 1 篇置顶，其余回落常规日期流）、列表首位原生轮播广告、首屏右侧精选赞助卡片与友情链接                                                                                                           |
| `/exotic/`                                                                       | **奇葩小国**专题页，严格匹配《奇葩小国》正篇覆盖的 44 个国家/地区代码（`src/lib/exotic.ts`，支持 Frontmatter `exotic` 显式覆盖）                                                                                                                                                                                                   |
| `/map/`                                                                          | **3D 测评地球**，基于 Natural Earth 矢量海岸线与国境线按主题色实时绘制，支持拖拽旋转、缩放与悬停停转，右侧常驻地区+文章双面板，并按 `reviewType` 严格隔离城市标记与计数                                                                                                                                                            |
| `/tags/`                                                                         | 星云标签画板与多标签/地区组合筛选，按 `reviewType` 隔离未选中标签与统计徽标                                                                                                                                                                                                                                                        |
| `/vendors/[slug]/`、`/countries/[code]/`                                         | 商家聚合页与国家/地区聚合页（同商家或同国家已发布测评 `>= 2` 篇时自动生成）                                                                                                                                                                                                                                                        |
| `/reviews/{规范化中文标题}-{测试日期YYYYMMDD}/`                                  | 测评正文页：桌面吸顶章节栏 / 移动折叠目录、购买表格与 `作者评价` 卡片、`vm-cpu-telemetry` ECharts `%st/%si` 缩放折线图、独服 SMBIOS/EDAC/RAID/SMART/NUMA 硬件核验、拆分式 IP 质量检测、带平台图标/语义状态/国旗的流媒体解锁表、双栈 `TCP 延迟测试`、脱敏 BGP 拓扑图、交互式 `路由追踪` / `TCP 大包回程路由` 选择器及独立随机广告位 |
| `/ads/`                                                                          | 广告位规格、报价分组与合作须知，由 `src/content/advertising/policy.md` 驱动                                                                                                                                                                                                                                                        |
| `/sitemap.xml`、`/rss.xml`、`/llms.txt`、`/llms-full.txt`、`/ai/reviews/[id].md` | 搜索引擎与 AI / GEO 友好端点，配合 `@resvg/resvg-wasm` 动态生成每篇测评的 OpenGraph 社交分享图（`/og/reviews/[id].png`）                                                                                                                                                                                                           |

---

## 本地开发

环境要求：**Node.js >= 22.12**（CI 使用 Node.js 24），统一使用 `npm ci` 与 `package-lock.json`。

```bash
npm ci
npm run hooks:install
npm run dev
```

- 本地开发默认监听 `http://127.0.0.1:4321/`；构建产物预览可使用 `npm run preview -- --port 4323`。
- 每份克隆首次执行一次 `npm run hooks:install` 启用仓库原生 `.githooks/pre-commit`。该 Hook 在隔离临时快照中检查实际暂存内容的 Prettier 格式、固定链接契约、Content Schema 与 MDX 构建，绝不自动改写工作区或污染本地预览缓存（详见 [Git Hook 使用说明](docs/git-hooks.md)）。

---

## 内容集合与配置入口

所有真实内容与站点开关均通过受 Zod Schema 校验的文件维护，不在组件或脚本中硬编码商家信息：

| 类别                    | 路径                                                               | 说明                                                                                                    |
| ----------------------- | ------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------- |
| 测评文章                | `src/content/posts/*.mdx`                                          | `reviewType: 'vps' \| 'dedicated'`，支持草稿（`draft: true`）与置顶（`pinned: true`）                   |
| 脱敏 BGP 拓扑图         | `public/archive-assets/<slug>/*.svg`                               | `review:import` 自动清洗脚本/外链并掩码本机 IP 与前缀后生成                                             |
| 首页轮播 / 右侧精选广告 | `src/content/ads/home/*.md`、`src/content/ads/home/featured/*.md`  | 独立维护，前端随机起序与排布，尊重 `prefers-reduced-motion`                                             |
| 文章顶 / 底 / 侧栏广告  | `src/content/ads/article-{top,bottom,sidebar}/*.md`                | 三处独立随机排序，互不串用                                                                              |
| 赞助商（Sponsors）      | `src/content/sponsors/*.md` + `src/assets/sponsors/*.svg`          | 仅在文章侧栏展示，独立控制启用状态                                                                      |
| 广告合作政策            | `src/content/advertising/policy.md`                                | 驱动 `/ads/` 页面内容                                                                                   |
| 友情链接                | `src/data/friends.json`                                            | 仅在首页底部渲染                                                                                        |
| 统计平台                | `src/config/analytics.json`                                        | 支持 GA4 与通用外部脚本统计（如 Umami），仅在生产白名单域名注入（见 [统计配置](docs/analytics.md)）     |
| 搜索引擎与 IndexNow     | `src/config/search-engines.json`                                   | 控制构建期内容摘要索引与部署后公网核验 + IndexNow 增量通知（见 [搜索引擎接入](docs/search-engines.md)） |
| 跑分报告 JSON Schema    | `schemas/bench/lowendaff-bench-{report,vps,dedicated}.schema.json` | 官方 `lowendaff-bench` Draft 2020-12 强校验契约（当前 `v0.1.5`）                                        |

更多编辑细则参见 [内容维护指南](docs/content-authoring.md)。

---

## 测评导入工作流与内置 Agent Skills

### 1. 从 `lowendaff-bench` JSON 自动导入（推荐）

新测评优先使用 `lowendaff-bench`（`v0.1.5+`，向下兼容 `v0.1.2` / `v0.1.4`）输出的 `--format json` 报告，配合社论元数据 JSON 一键合成标准 `.mdx` 与脱敏 BGP SVG：

```bash
# 1) Dry-run 预检固定链接唯一性、标准章节完整性与客观缺测声明
npm run review:import -- \
  --report test-results/bench-import/report.json \
  --meta test-results/bench-import/editorial.json \
  --out src/content/posts/<slug>.mdx \
  --dry-run

# 2) 生成草稿（默认 draft: true）或追加 --publish 直接设为正式发布
npm run review:import -- \
  --report test-results/bench-import/report.json \
  --meta test-results/bench-import/editorial.json \
  --out src/content/posts/<slug>.mdx \
  --overwrite
```

- **隐私与安全护栏**：即使原始报告开启 `show_ip: true`，导入器也会自动掩码本机 IPv4/IPv6、宣告前缀、`ip.quality` 备注、`network.tcping` / `network.trace` 错误诊断与 BGP SVG 节点文本，并拦截未知测试插件防止静默丢数据。
- **固定链接冻结契约**：测评地址统一为 `/reviews/{规范化中文标题}-{测试日期YYYYMMDD}/`（保留末尾 `/`），与文件名解耦。非草稿文章一旦提交即永久冻结，全站作为全新站点运行，不生成旧链接别名或 301 跳转（见 [模板与 URL 说明](templates/reviews/README.md)）。
- **手工编写模板**：不使用跑分 JSON 时，可从 [`templates/reviews/`](templates/reviews/README.md) 复制 VPS / 独服模板编写，并运行 `npm run urls:fill` 自动补全缺失的 `permalink`。

### 2. 仓库内置 AI Agent Skills

仓库在 `.agents/skills/` 下内置并随 Git 同步两份专用测评发布 Skill，供支持 `SKILL.md` 的 AI 编码助手开箱即用：

| Skill                        | 路径                                                                                                       | 适用范围                                                                                                                                                                           |
| ---------------------------- | ---------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `lowendaff-vps-review`       | [`.agents/skills/lowendaff-vps-review/SKILL.md`](.agents/skills/lowendaff-vps-review/SKILL.md)             | **VPS / 云主机 / 虚拟机 / 容器**（`reviewType: 'vps'`）：6 列紧凑套餐表、`vm-cpu-telemetry` `%st/%si` 采样折线图、原生/DNS 解锁、双栈 TCP 延迟与三网回程路由导入与验收             |
| `lowendaff-dedicated-review` | [`.agents/skills/lowendaff-dedicated-review/SKILL.md`](.agents/skills/lowendaff-dedicated-review/SKILL.md) | **物理独立服务器 / 裸金属**（`reviewType: 'dedicated'`）：单机 `offer` 或多现机 `plans`、SMBIOS 内存插槽与降频/ECC 核验、RAID/ZFS 与 SMART 硬盘健康鉴定、NUMA 拓扑及多网口链路验收 |

> 其余通用第三方 UI 审查与 Figma 协作 Skill（如 `apple-design-skill`、`impeccable`、`unslop`、`web-design-guidelines`、`figma-*`）由开发者按需挂载在本地 `.agents/skills/`（已被 `.gitignore` 排除），不在本仓库重复托管。

---

## 质量门禁与本地验证

提交前或修改解析器、Schema、模板与集合逻辑后，请**串行**执行以下检查（`verify:templates`、`verify:markdown` 与 `verify:pipeline` 在隔离工作区注入合成夹具验证，切勿与构建或格式检查并行运行）：

```bash
npm run format:check
npm run urls:check
npm run check:staged
npm run verify:urls
npm run verify:hooks
npm run verify:map
npm run verify:types
npm run check
PUBLIC_SITE_INDEXABLE=true npm run build
PUBLIC_SITE_INDEXABLE=true npm run verify:release
npm run build
npm run verify:release
npm run verify:readable
npm run verify:bench
npm run verify:seo
npm run verify:indexnow
npm run verify:analytics
npm run verify:fonts
npm run verify:templates
npm run verify:markdown
npm run verify:pipeline
```

部署脚本单元测试可执行 `python3 -m unittest discover -s tests/deployment -v`，说明见 [验证指南](docs/verification.md)。

---

## 目录结构

```text
.
├── .agents/skills/          # 仓库内置 VPS / 独立服务器测评导入与发布 Agent Skills
├── .github/workflows/       # Content validation（格式/契约/构建）与 Deploy static site 工作流
├── .githooks/               # 原生 pre-commit 暂存快照隔离校验
├── deploy/                  # OpenResty 配置片段与 Webhook 原子发布/回滚 Python 脚本
├── docs/                    # 内容编写、统计、搜索引擎、Git Hook、部署与验证规范文档
├── public/                  # 品牌标识、OFL 字体许可、50m 地球地理数据与脱敏 BGP SVG（archive-assets/）
├── schemas/bench/           # lowendaff-bench 官方 JSON Schema（report / vps / dedicated）
├── scripts/                 # 报告导入器、构建后字体子集与 IndexNow 生成器、全套 verify:* 门禁
├── src/
│   ├── assets/sponsors/     # 在投赞助商矢量标识 SVG
│   ├── components/          # 列表、3D 地球面板、路由探索器、ECharts 图表、解锁图标与五处广告组件
│   ├── config/              # analytics.json 与 search-engines.json
│   ├── content/             # posts、ads、sponsors、advertising 集合数据
│   ├── data/                # 友情链接配置（friends.json）
│   ├── layouts/             # 全局外壳 BaseLayout 与测评详情 ReviewLayout
│   ├── lib/                 # Markdown 解析、跑分报告导入、置顶随机抽签、地球几何、OG 渲染与 SEO 工具
│   ├── loaders/             # Astro Content Loader（将易读测评 Markdown 转为结构化视图模型）
│   ├── pages/               # 全站静态路由、RSS、Sitemap、llms.txt、AI Markdown 镜像与动态国旗/OG 端点
│   ├── scripts/             # 按需渐进增强的客户端交互脚本（主题、轮播、3D 地球、路由切换、ECharts）
│   └── styles/              # Notion 暖纸 / 深墨语义 Token 与响应式排版样式（构建期自动子集化中文字体）
├── templates/reviews/       # 手工编写 VPS / 独立服务器测评模板与填写说明
└── tests/                   # lowendaff-bench 跑分夹具与部署脚本单元测试
```

---

## 部署架构

1. **构建与校验**：推送 `main` 或发起 Pull Request 时，GitHub Actions `Content validation`（检查名 `Article format and build`）运行格式、URL 冻结、Schema、构建与正反例回归；仅 `main` 分支成功构建后上传静态产物。
2. **签名 Webhook 发布**：`Deploy static site` 工作流向服务器 `adnanh/webhook` 发送 HMAC 签名通知，`deploy/deploy.py` 下载对应构建产物、校验收录标志（本地/PR 默认 `noindex`，线上由 `SITE_INDEXABLE` 与服务器 `LOWENDAFF_SITE_INDEXABLE` 双重确认）并原子切换软链接，服务器无需安装 Node.js。
3. **上线回执与主动推送**：发布完成后自动核验公网 `https://lowendaff.com/deployment.json` 的提交哈希与运行编号，并对比内容摘要向搜索引擎发送 IndexNow 增量通知（详见 [部署指南](docs/deployment.md) 与 [发布指南](docs/release-guide.md)）。
