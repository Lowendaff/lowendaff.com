# LowEndAFF _(lowendaff.com)_

[![standard-readme compliant](https://img.shields.io/badge/readme%20style-standard-brightgreen.svg?style=flat-square)](https://github.com/RichardLitt/standard-readme)
[![Article format and build](https://img.shields.io/github/actions/workflow/status/Lowendaff/lowendaff.com/content-validation.yml?branch=main&style=flat-square&label=build)](https://github.com/Lowendaff/lowendaff.com/actions/workflows/content-validation.yml)
[![Astro](https://img.shields.io/badge/Astro-7.4-FF5D01?style=flat-square&logo=astro&logoColor=white)](https://astro.build/)
[![Bun](https://img.shields.io/badge/bun-%3E%3D1.4.0-f9f1e1?style=flat-square&logo=bun&logoColor=14151a)](https://bun.sh/)
[![Content License: CC BY 4.0](https://img.shields.io/badge/content-CC%20BY%204.0-lightgrey.svg?style=flat-square)](https://creativecommons.org/licenses/by/4.0/)

> 基于 Astro 7 构建的全球 VPS 与独立服务器硬件跑分、IP 质量、流媒体解锁与回程路由静态测评站点。

[LowEndAFF](https://lowendaff.com/) 采用 Astro 7、Content Collections、MDX、Tailwind CSS v4 与 ECharts 6 构建，遵循 Notion 暖纸 / 深墨编辑室视觉规范（详见 [`DESIGN.md`](DESIGN.md) 与 [`PRODUCT.md`](PRODUCT.md)）。全站测评文章、五处独立广告位、赞助商名录与合作政策均由经过 Zod Schema 强校验的静态文件驱动，通过 GitHub Actions 构建产物并经签名 Webhook 自动原子发布至 1Panel / OpenResty。

关于命名差异的说明：GitHub 远端仓库以生产域名命名为 `lowendaff.com`（`Lowendaff/lowendaff.com`），`package.json` 因遵循 npm 包命名规范使用 `lowendaff-ui`，本地开发工作区目录通常命名为 `lowendaff_ui`。

## 内容列表

- [安全](#安全)
- [背景](#背景)
- [安装](#安装)
  - [依赖](#依赖)
- [用法](#用法)
  - [CLI](#cli)
- [站点路由与内容集合](#站点路由与内容集合)
- [内置 Agent Skills](#内置-agent-skills)
- [目录结构](#目录结构)
- [部署架构](#部署架构)
- [主要维护人员](#主要维护人员)
- [致谢](#致谢)
- [参与贡献方式](#参与贡献方式)
- [许可证](#许可证)

## 安全

- **被测机隐私强制脱敏**：`bun run review:import` 在导入 `lowendaff-bench` JSON 报告时，无论原报告 `show_ip` 是否开启，均强制掩码本机公网 IPv4/IPv6、宣告前缀、`ip.quality` 备注、`network.tcping` / `network.trace` 错误诊断及 BGP SVG 文本，并通过严格 XML 白名单拦截含 `<script>`、`<foreignObject>`、内联事件或外部 URL 引用的 SVG 资源。
- **前端脚本与统计门禁**：统计配置统一收敛于 [`src/config/analytics.json`](src/config/analytics.json)，构建期校验 HTTPS 地址与安全 `data-*` 属性，拒绝内联事件处理器，且仅在正式收录构建及白名单域名（`lowendaff.com`）下注入。
- **零信任静态发布**：生产服务器不安装 Node.js 或 Bun、不保存 GitHub 长期凭据；`deploy/deploy.py` 校验 HMAC 签名、归档 SHA-256 摘要、路径穿越防护以及构建端 `SITE_INDEXABLE` 与服务端 `LOWENDAFF_SITE_INDEXABLE` 双重一致策略后才切换软链接。

## 背景

服务器选购高度依赖真实的硬件基准、IP 纯净度与三网回程数据，但传统动态博客难以对上百张跑分与路由表格进行字段级契约校验和响应式排版优化。LowEndAFF 将全站重构为纯静态编辑室架构：

1. **自动化采集与呈现闭环**：配合 [`lowendaff-bench`](schemas/bench/)（`v0.1.5+`，向下兼容 `v0.1.2` / `v0.1.4`）JSON Schema，自动渲染虚拟机 `%st/%si` ECharts 时间轴折线图、物理独服 SMBIOS 内存插槽与 SMART 硬盘健康表、拆分式 IP 质量检测、带品牌与状态图标的流媒体解锁表、双栈 TCP 延迟以及交互式 6 列回程路由探索器。
2. **冻结语义链接**：测评固定链接采用 `/reviews/{规范化中文标题}-{测试日期YYYYMMDD}/`（保留末尾 `/`），非草稿提交后由 Git Hook 与 CI 永久冻结，无历史重定向包袱。
3. **搜索与 AI 双友好**：除标准 JSON-LD、动态 ResVG OpenGraph 分享图、RSS、Sitemap 与 IndexNow 增量推送外，原生生成 `/llms.txt`、`/llms-full.txt` 与单篇纯 Markdown 镜像 `/ai/reviews/[id].md`。

## 安装

克隆仓库并安装锁定依赖与原生提交前校验钩子：

```sh
git clone https://github.com/Lowendaff/lowendaff.com.git
cd lowendaff.com
bun install --frozen-lockfile
bun run hooks:install
```

### 依赖

- [Bun](https://bun.sh/) `>= 1.4.0`（GitHub Actions CI 使用 Bun `1.4.5`，严禁混用非 `bun.lock` 锁文件）。
- [Python 3](https://www.python.org/)（仅运行部署脚本单元测试 `tests/deployment/test_deploy.py` 或服务端 `deploy/deploy.py` 时需要）。
- 每份克隆执行一次 `bun run hooks:install` 将本地 `core.hooksPath` 指向 [`.githooks`](docs/git-hooks.md)，在隔离临时索引中校验暂存内容，不会改写工作区或破坏开发缓存。

## 用法

启动本地开发服务器（默认监听 `http://127.0.0.1:4321/`）或构建并预览生产静态产物：

```sh
# 本地热更新开发（默认 PUBLIC_SITE_INDEXABLE=false）
bun run dev

# 生产模式构建与本地预览
bun run build
bun run preview -- --port 4323
```

### CLI

常用测评导入、链接维护与全套串行质量门禁命令（详见 [`docs/verification.md`](docs/verification.md)）：

```sh
# 1. 从 lowendaff-bench JSON 报告预检并导入测评文章与脱敏 BGP SVG
bun run review:import -- \
  --report path/to/report.json \
  --meta path/to/editorial.json \
  --out src/content/posts/<slug>.mdx \
  --dry-run

bun run review:import -- \
  --report path/to/report.json \
  --meta path/to/editorial.json \
  --out src/content/posts/<slug>.mdx \
  --overwrite --publish

# 2. 手工模板文章补齐缺失 permalink / 校验 URL 唯一性与冻结基线 / 主动校验暂存区
bun run urls:fill
bun run urls:check
bun run check:staged

# 3. 串行执行代码格式、类型、构建与契约测试（夹具测试严禁与构建并行）
bun run format:check
bun run verify:urls
bun run verify:hooks
bun run verify:map
bun run verify:types
bun run check
PUBLIC_SITE_INDEXABLE=true bun run build && PUBLIC_SITE_INDEXABLE=true bun run verify:release
bun run build && bun run verify:release
bun run verify:readable
bun run verify:bench
bun run verify:seo
bun run verify:indexnow
bun run verify:analytics
bun run verify:fonts
bun run verify:templates
bun run verify:markdown
bun run verify:pipeline
python3 -m unittest discover -s tests/deployment -v
```

## 站点路由与内容集合

### 核心页面路由

| 路由                                                                             | 功能说明                                                                                                                                                                                     |
| -------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `/`、`/vps/`、`/dedicated/`                                                      | 测评主列表（每页 20 条），支持「全部 / VPS / 独立服务器」视角切换、按商家去重随机置顶（同商家多篇 `pinned: true` 随机抽 1 篇置顶，其余回落常规日期流）、列表轮播广告、右侧精选赞助与友情链接 |
| `/exotic/`                                                                       | **奇葩小国**专题页，严格匹配 `src/lib/exotic.ts` 定义的 44 个《奇葩小国》正篇国家/地区代码（支持 Frontmatter `exotic` 显式覆盖）                                                             |
| `/map/`                                                                          | **3D 测评地球**，基于 Natural Earth 50m 矢量海岸线与国境线绘制，支持拖拽缩放、悬停停转、右侧常驻地区+文章双面板及 `reviewType` 严格隔离                                                      |
| `/tags/`、`/vendors/[slug]/`、`/countries/[code]/`                               | 星云标签画板（按 `reviewType` 隔离标签与计数、内置聚合页直达入口），以及全量已发布商家聚合页与满 2 篇已发布文章自动生成的国家/地区聚合页                                                     |
| `/topics/`、`/residential-ip-vps/`、`/native-ip-vps/`、`/premium-network-vps/`、`/storage-vps/`、`/port-25-vps/`、`/bgp-vps/`、`/leased-line-vps/` | **VPS 专题总览与七大实测对比专题页**：人工核验家宽 ISP 机型（`residentialIp: true`）、RIR 权威核验原生 IP（`Reg × DC × Geo`）、精品网回程（`CN2 GIA / AS9929 / CMIN2`）、人工核验专项存储型大盘鸡（`storageVps: true`）、开放 25 端口邮局 VPS、人工核验 BGP Session VPS（`bgpSession: true`）与跨境专线 VPS（`leasedLine`，区分公网直连与国内云厂前置）对比 |
| `/reviews/{规范化中文标题}-{测试日期YYYYMMDD}/`                                  | 测评详情页：吸顶章节栏 / 移动折叠目录、套餐表、`作者评价` 卡片、硬件/解锁/延迟/BGP/回程交互面板、动态 OG 图（`/og/reviews/[id].png`）与三处文章广告位                                        |
| `/ads/`                                                                          | 广告位规格、报价分组与合作须知                                                                                                                                                               |
| `/sitemap.xml`、`/rss.xml`、`/llms.txt`、`/llms-full.txt`、`/ai/reviews/[id].md` | 搜索引擎索引、RSS 订阅与 AI 大模型纯文本/Markdown 镜像端点                                                                                                                                   |

### 内容集合与配置文件

| 内容类别             | 维护路径                                                                                      | 参考文档                                                                                     |
| -------------------- | --------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------- |
| 测评文章与手工模板   | `src/content/posts/*.mdx`、[`templates/reviews/`](templates/reviews/README.md)                | [`docs/content-authoring.md`](docs/content-authoring.md)                                     |
| 五处独立广告位       | `src/content/ads/{home,home/featured,article-top,article-bottom,article-sidebar}/*.md`        | [`docs/content-authoring.md`](docs/content-authoring.md)                                     |
| 赞助商与广告政策     | `src/content/sponsors/*.md`、`src/assets/sponsors/*.svg`、`src/content/advertising/policy.md` | [`docs/content-authoring.md`](docs/content-authoring.md)                                     |
| 友情链接             | `src/data/friends.json`                                                                       | —                                                                                            |
| 统计与 IndexNow 配置 | `src/config/analytics.json`、`src/config/search-engines.json`                                 | [`docs/analytics.md`](docs/analytics.md)、[`docs/search-engines.md`](docs/search-engines.md) |
| 跑分报告 Schema      | `schemas/bench/lowendaff-bench-{report,vps,dedicated}.schema.json`                            | [`templates/reviews/README.md`](templates/reviews/README.md)                                 |

## 内置 Agent Skills

仓库在 `.agents/skills/` 下内置并随版本控制同步两份专用测评发布 Skill，供支持 `SKILL.md` 的 AI 编程助手直接加载：

- **[`lowendaff-vps-review`](.agents/skills/lowendaff-vps-review/SKILL.md)**：面向 VPS / 云主机 / 虚拟机 / 容器（`reviewType: 'vps'`），涵盖 6 列紧凑套餐表、`vm-cpu-telemetry` `%st/%si` 折线图、原生/DNS 流媒体解锁、双栈 TCP 延迟与三网回程路由导入及发布门禁。
- **[`lowendaff-dedicated-review`](.agents/skills/lowendaff-dedicated-review/SKILL.md)**：面向物理独立服务器 / 裸金属（`reviewType: 'dedicated'`），涵盖单机 `offer` 或多现机 `plans`、SMBIOS 内存插槽与 ECC 核验、RAID/ZFS 与 SMART 硬盘健康鉴定、NUMA 拓扑及多网口链路验收。

## 目录结构

```text
.
├── .agents/skills/          # 随仓库同步的 VPS / 独立服务器测评发布 Agent Skills
├── .github/workflows/       # Content validation（格式/契约/构建）与 Deploy static site 工作流
├── .githooks/               # 原生 pre-commit 暂存快照隔离校验钩子
├── deploy/                  # OpenResty 配置片段、systemd 单元与 Webhook 原子发布/回滚脚本
├── docs/                    # 内容维护、统计、搜索引擎、Git Hook、部署与验证规范
├── public/                  # 品牌图片、OFL 字体许可、50m 地球拓扑数据与脱敏 BGP SVG
├── schemas/bench/           # lowendaff-bench Draft 2020-12 官方 JSON Schema
├── scripts/                 # 报告导入器、构建后字体子集与搜索摘要生成器、verify:* 门禁脚本
├── src/
│   ├── assets/sponsors/     # 赞助商矢量标识 SVG
│   ├── components/          # 列表、3D 地球面板、路由探索器、ECharts 图表、解锁图标与广告组件
│   ├── config/              # 统计与搜索引擎配置文件
│   ├── content/             # posts、ads、sponsors、advertising 集合内容
│   ├── data/                # 友情链接数据
│   ├── layouts/             # 全局外壳 BaseLayout 与测评阅读布局 ReviewLayout
│   ├── lib/                 # Markdown 解析、报告导入、随机置顶、地球几何、OG 渲染与 SEO 工具
│   ├── loaders/             # Astro Content Loader
│   ├── pages/               # 全站静态路由与 XML / TXT / Markdown / SVG / PNG 端点
│   ├── scripts/             # 客户端渐进增强交互脚本
│   └── styles/              # Notion 暖纸 / 深墨语义主题与响应式排版样式
├── templates/reviews/       # 手工测评写作模板与填写指南
└── tests/                   # 离线跑分夹具与部署脚本单元测试
```

## 部署架构

推送 `main` 分支后，[`content-validation.yml`](.github/workflows/content-validation.yml)（检查名 `Article format and build`）运行全量构建与正反例回归并上传静态产物；随后 [`deploy.yml`](.github/workflows/deploy.yml) 向服务器 `adnanh/webhook` 发送签名通知，由 `deploy/deploy.py` 完成校验与原子切换，并在核对公网 `https://lowendaff.com/deployment.json` 回执后触发 IndexNow 增量提交。完整运维与回滚流程见 [`docs/deployment.md`](docs/deployment.md) 与 [`docs/release-guide.md`](docs/release-guide.md)。

## 主要维护人员

- [@JamCh01](https://github.com/JamCh01)

## 致谢

- [Astro](https://astro.build/)、[Tailwind CSS](https://tailwindcss.com/) 与 [Apache ECharts](https://echarts.apache.org/) 提供静态构建、样式与数据可视化能力。
- [Iconify](https://iconify.design/)（`flagpack`、`mingcute`、`logos`、`simple-icons`、`arcticons`）与 [Noto Sans SC](https://fonts.google.com/noto/specimen/Noto+Sans+SC) 提供矢量图标与可变中文字体。
- [standard-readme](https://github.com/RichardLitt/standard-readme) 与 [zj-git-guide](https://zj-git-guide.readthedocs.io/zh-cn/latest/readme/%E5%BC%95%E8%A8%80/) 提供自述文档结构规范参考。

## 参与贡献方式

如有站点问题反馈、数据勘误或功能建议，欢迎在 [GitHub Issues](https://github.com/Lowendaff/lowendaff.com/issues) 中提出。

仓库接受修正错误与改进工程质量的 Pull Request：

1. 提交前请先运行 `bun run hooks:install` 并通过 `bun run format:check`、`bun run check`、`bun run build` 及相关 `bun run verify:*` 门禁（所有 PR 均须通过 `Article format and build` CI 检查）。
2. 请勿在未获授权的情况下恢复已撤下的历史测评文章，或将模板占位内容设为 `draft: false`。
3. 编辑 `README.md` 时，请遵循 [standard-readme](https://github.com/RichardLitt/standard-readme) 规范。

## 许可证

UNLICENSED © 2026 LowEndAFF（仓库源码、品牌资产与商业配置保留所有权利；公开发布的测评文章正文除另有声明外采用 [CC-BY-4.0](https://creativecommons.org/licenses/by/4.0/) 许可，中文字体子集遵循 [`public/fonts/OFL-NotoSansSC.txt`](public/fonts/OFL-NotoSansSC.txt) 中的 `OFL-1.1` 许可）。
