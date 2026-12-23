# Repository Guidelines

## Project & Structure

LowEndAFF 基于 Astro 7、Content Collections、MDX、Tailwind CSS v4 与 ECharts 6 构建，专注全球 VPS 与物理独立服务器硬件性能、IP 质量、流媒体解锁、三网带宽/延迟及回程路由测试手记。

- `src/pages/`：全站路由、RSS、Sitemap、`llms.txt` / `llms-full.txt`、AI Markdown 镜像与动态国旗/OG 端点。
- `src/layouts/` 与 `src/components/`：全局外壳、测评阅读布局、3D 地球面板、路由探索器、ECharts `%st/%si` 图表、流媒体解锁图标与五处独立广告组件。
- `src/lib/` 与 `src/loaders/`：易读 Markdown 解析、`lowendaff-bench` JSON 导入、按商家去重随机置顶、地球几何、OG 渲染与 SEO 工具。
- `src/styles/`：Notion 暖纸 / 深墨视觉系统（详见 `DESIGN.md` 与 `PRODUCT.md`）。
- `schemas/bench/`：`lowendaff-bench` 官方 Draft 2020-12 JSON Schema（`report` / `vps` / `dedicated`）。
- `.agents/skills/`：随仓库同步的内置测评发布 Skills（`lowendaff-vps-review` 与 `lowendaff-dedicated-review`）。
- `docs/`：日常内容维护、统计、搜索引擎、Git Hook、部署与验证规范。

## Commands & Style

使用 Bun >= 1.4.0 与纯文本锁文件 `bun.lock`：`bun install --frozen-lockfile`、`bun run hooks:install`、`bun run dev`、`bun run build`。提交前或修改核心逻辑后**串行**执行：

- `bun run format:check`、`bun run urls:check`、`bun run verify:urls`、`bun run verify:hooks`、`bun run verify:map`、`bun run verify:types`、`bun run check`
- `PUBLIC_SITE_INDEXABLE=true bun run build && PUBLIC_SITE_INDEXABLE=true bun run verify:release`
- `bun run build`、`bun run verify:release`、`bun run verify:readable`、`bun run verify:bench`、`bun run verify:seo`、`bun run verify:indexnow`、`bun run verify:analytics`、`bun run verify:fonts`
- 集合/模板变更另执行 `bun run verify:templates`、`bun run verify:markdown`、`bun run verify:pipeline`（隔离工作区夹具测试，严禁与构建或格式检查并行）；部署脚本变更另执行 `python3 -m unittest discover -s tests/deployment -v`。详见 `docs/verification.md` 与 `docs/deployment.md`。

GitHub `Content validation`（检查名 `Article format and build`，Bun 1.4.5）在 push / PR / 手工触发时运行全套校验；`main` 成功构建后由独立 `Deploy static site` 工作流经签名 Webhook 通知服务器原子发布并触发 IndexNow 增量推送，PR 不部署。

遵循 Prettier（两空格、单引号），组件 PascalCase，路径 kebab-case。静态正文优先，客户端脚本按需渐进增强。

## Content & UI Contracts

- **固定链接冻结与双语架构（`zh-CN` / `en`）**：中文根站点测评地址使用 `/reviews/{规范化中文标题}-{测试日期YYYYMMDD}/`，英文子路径 `/en/` 使用纯 ASCII 语义地址 `/en/reviews/{english-slug}-{测试日期YYYYMMDD}/`（均保留末尾 `/`，与文件名解耦；详见 `docs/i18n.md`）。`bun run urls:fill` 仅补缺；已提交非草稿的 `permalink` 与 `en.permalink` 永久冻结，草稿同样校验唯一性。所有 HTML 页输出双向 `hreflang`（`zh-Hans` / `en` / `x-default`），首次访问按浏览器语言识别并记住手动切换偏好（搜索引擎与 AI 爬虫豁免自动跳转）。全新站点不兼容旧地址，禁止 `redirectFrom` / `originalUrl`、静态跳转页或 `_redirects`，RSS 使用 `/rss.xml` 与 `/en/rss.xml`。
- **数据驱动与导入流水线**：真实测评只存 `src/content/posts/*.mdx`，经 Zod 与 `getCollection()` 渲染，不在 Astro/TS 硬编码商家数据；已撤下历史文章（如 `100tb-cn2`、`panstarcloud-singapore`）严禁自动恢复，模板占位内容严禁发布。新文章优先从 `lowendaff-bench`（`v0.1.7+`，向下兼容 `v0.1.2`–`v0.1.6`）JSON 经 `bun run review:import` 生成标准 `.mdx` 与脱敏 BGP SVG（强制掩码本机 IP/CIDR/备注/诊断，未知插件主动报错拒绝静默丢数据）；手工模板位于 `templates/reviews/`。声明 `benchVersion` 的文章强校验标准章节完整性（客观缺测须在 `omittedSections` 显式声明）与 6 列路由表头（`跳数 | 应答地址（脱敏） | ASN | 运营商 | 位置 | 最小 RTT（ms）`）。
- **导航、分类、对比专题、奇葩小国与置顶**：主导航为「首页、VPS 专题、奇葩小国、测评地图、标签云、IP 质量检测、拨测、广告」，顶栏右侧提供全站标题搜索命令面板（`⌘K` / `/`，按语言懒加载 `/api/search-{zh,en}.json` 直达文章，不新增 `.html` 搜索页且不占用 IndexNow 的 `search-index.json`）；友链（`src/data/friends.json`）仅首页底部展示。`reviewType: vps | dedicated`（缺省 `vps`）驱动首页、标签云与 `/map/`（3D 地球 + 右侧常驻地区/文章双面板）的「全部 / VPS / 独立服务器」严格隔离视角，所有文章（含草稿）必填精确 `geo: { city, latitude, longitude }`。全量已发布商家自动生成 `/vendors/[slug]/` 与 `/en/vendors/[slug]/` 商家聚合页（`MIN_VENDOR_HUB_POSTS = 1`），满 2 篇的国家生成 `/countries/[code]/` 地区聚合页，`/vps/` 与 `/dedicated/` 自动汇总跨商家实测横评总表（`sysbench`、`%st`、`fio` 4K IOPS、IP 属性与三网回程），`/methodology/` 与 `/en/methodology/` 统一披露 `lowendaff-bench` 测试与判读规范，`/topics/` 与 `/en/topics/` 汇总全部 VPS 横评专题入口，并由文章数据派生 `/native-ip-vps/`（RIR 顶层核验原生 IP，严禁与家宽混用）、`/premium-network-vps/`（普通家庭带宽常规探针验证的精品网回程）、显式 `residentialIp: true` 人工核验驱动的 `/residential-ip-vps/`（家宽 IP VPS）、显式 `storageVps: true` 人工核验驱动的 `/storage-vps/`（专项存储型与大盘鸡 VPS 磁盘读写对比）、`/port-25-vps/`（出站 25 端口连通与 DNSBL 黑名单对比）、显式 `bgpSession: true` 人工核验驱动的 `/bgp-vps/`（BGP Session VPS）及结构化 `leasedLine` 元数据驱动的 `/leased-line-vps/`（IEPL / IPLC / IX 专线 VPS）七大双语对比专题页。`/exotic/` 严格匹配 `src/lib/exotic.ts` 定义的 44 个《奇葩小国》正篇地区代码（支持 `exotic: boolean` 显式覆盖）。`pinned: true` 支持同一商家多篇置顶时前端每次随机抽取 1 篇置顶，同商家其余置顶文回落常规日期流并隐藏置顶徽标。
- **商业位与统计/索引**：五处广告由 `src/content/ads/{home,home/featured,article-top,article-bottom,article-sidebar}/` 独立控制（前端随机排布，尊重 `prefers-reduced-motion`），Sponsors 独立集合仅文章侧栏展示，`/ads/` 由 `src/content/advertising/policy.md` 驱动。统计统一由 `src/config/analytics.json` 管理（支持 GA4 与外部脚本如 Umami，仅生产白名单域名加载）；IndexNow 由 `src/config/search-engines.json` 管理。
- **视觉与阅读体验**：Notion 暖纸 / 深墨语义主题（`DESIGN.md`），国家国旗统一使用 `@iconify-json/flagpack` 矢量 SVG，界面图标使用 `@iconify-json/mingcute`，流媒体解锁表自动匹配品牌图标、语义状态图标（`✓` / `✕` / `?`）与区域国旗。默认跟随系统并保留三档主题切换（焦点恢复须 `focus({ preventScroll: true })`）。桌面端常规表格零横向溢出，数字等宽左对齐，桌面吸顶横向章节栏、移动折叠目录，保留真实测试日期与 Affiliate 披露。

## Skills Reference

| Skill 路径                                           | 调用时机                                                                                                                                                                                                          |
| ---------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `.agents/skills/lowendaff-vps-review/SKILL.md`       | 仓库内置：VPS / 云主机 / 容器 `lowendaff-bench` JSON 导入、6 列套餐表、`%st/%si`、`shuorenhua-server-review` + `shuorenhua` 双语评价审校与发布验收（同步 `viking://~/skills/lowendaff-vps-review`）               |
| `.agents/skills/lowendaff-dedicated-review/SKILL.md` | 仓库内置：独立服务器 / 物理裸机 `lowendaff-bench` JSON 导入、SMBIOS/EDAC/RAID/SMART 验机、`shuorenhua-server-review` + `shuorenhua` 双语评价审校与发布验收（同步 `viking://~/skills/lowendaff-dedicated-review`） |
| `~/.agents/skills/shuorenhua-server-review/SKILL.md` | 本机全局与 OpenViking 同步（`viking://~/skills/shuorenhua-server-review`）：说人话评论服务器（定位先行、三网直连/中转判断、IP 直出与行业术语中英对照）                                                            |
| `~/.agents/skills/shuorenhua/SKILL.md`               | 本机全局与 OpenViking 同步（`viking://~/skills/shuorenhua`）：测评 `verdict` / `## 评` / `en.verdict` / `en.verdictMarkdown` 双语去 AI 味与事实保真审校                                                           |
| 本机可选设计/Figma Skills（`.gitignore` 忽略）       | 界面审查或 Figma 协作时按本机挂载读取 `apple-design-skill`、`web-design-guidelines`、`impeccable`、`unslop`、`figma-*`                                                                                            |
