# 内容维护指南

## 数据归属

所有真实测评数据放在 `src/content/posts/*.mdx`。广告按位置放在 `src/content/ads/`，Sponsors 放在 `src/content/sponsors/*.md`；页面和组件只读取集合、排版和处理交互。不要修改测试夹具或仓库外归档的旧 JSON 来更新页面。

Astro 在开发时监听内容，在构建时生成静态页面。Markdown 改动不是线上实时更新；部署后需重新运行构建并发布。无需修改 `.astro` 商家名单、数量或分组。

## 文章地址

文章地址由 Frontmatter `permalink` 管理，采用 `/reviews/{规范化标题}-{测试日期YYYYMMDD}/`。填写标题和 `testedAt` 后运行 `npm run urls:fill`；已有地址不被覆盖。运行 `npm run urls:check` 可在提交前检查缺失、格式、重复及已发布地址变更。完整流程见 `templates/reviews/README.md`。

## 测评地图

`/map/` 的 3D 地球只展示已发布测评。所有文章必须填写 `geo: { city, latitude, longitude }`，包括草稿；字段缺失、空城市、非数值或超出经纬度范围会阻止构建与提交。填写示例见 [模板坐标说明](../templates/reviews/README.md#地球地图坐标必填)。每次复测保留该城市名称与坐标，地图自动聚合文章，不用修改页面代码。

## 提交前校验

每份克隆运行一次 `npm run hooks:install`。以后提交文章时会自动校验实际暂存的排版、URL、Schema 和 MDX；失败将阻止提交。修复后重新 `git add`，也可用 `npm run check:staged` 主动检查。详情见 [Git hooks](git-hooks.md)。

## 广告

五个位置分别维护，目录决定投放位置：

| 位置               | Markdown 目录                        | 集合 / 组件                                     |
| ------------------ | ------------------------------------ | ----------------------------------------------- |
| 首页测试记录轮播   | `src/content/ads/home/*.md`          | `homeAds` / `HomeFeedCarousel.astro`            |
| 首页「赞助商精选」 | `src/content/ads/home/featured/*.md` | `homeFeaturedAds` / `HomeAds.astro`             |
| 文章头             | `src/content/ads/article-top/`       | `articleTopAds` / `ArticleTopAds.astro`         |
| 文章尾             | `src/content/ads/article-bottom/`    | `articleBottomAds` / `ArticleBottomAds.astro`   |
| 文章侧边栏         | `src/content/ads/article-sidebar/`   | `articleSidebarAds` / `ArticleSidebarAds.astro` |

一份 Markdown 只属于一个位置，例如 `src/content/ads/home/example-cloud.md`：

```yaml
---
name: Example Cloud
title: Example Cloud 东京云服务器
description: 东京系列走国际线路，适合主要面向日本本地用户的网站。
url: https://example.com/products
tags: [东京, 国际线路]
theme: indigo
enabled: true
order: 10
source: 商家素材来源或核验记录
---
```

- 不再填写 `placements`，旧字段会被 Schema 拒绝。把文件放入对应目录即可投放；根目录不放广告文件。
- 同一商家投放多个位置时，分别创建文件。各位置的文案、链接、主题、启用状态互相独立，不会联动；移动文件到另一目录即改变投放位置。
- `enabled: false` 或删除文件只移除该位置的广告，其他位置不受影响。
- `theme` 可选 `indigo`、`orange`、`teal`、`slate`，对应现有主题样式。
- `order` 只控制无 JavaScript 时的基础顺序，不提供优先曝光。每个文章位置独立随机排列；首页先随机，再连续循环。
- 首页轮播和精选分别判断是否有广告。轮播仅有一家时静态展示，多家时可以自动或手动切换；精选卡片全部列出。两个位置互不补位。
- 所有广告先介绍商家和产品线。标题写「商家名 + 系列或服务」，正文说明适合谁，以及地区、线路、接入方式等有助于选择的区别。描述服务对象时统一称为「用户」。同一商家投放多处时，每处选不同的产品线或地区。
- 标题、正文和标签都不列具体套餐、处理器型号、核数、内存、磁盘、端口速率、流量配额或促销价。CN2、IPv6 等线路与协议名称可以保留；KVM、重装系统等通用功能不单独当卖点。推广链接保留在 `url`，商家产品页或官方公告写入 `source`。
- 商家、标题、简介、链接与标签均来自 Frontmatter；Markdown 正文可写维护备注，目前不向页面展示。

## Sponsors

```yaml
---
name: Example Cloud
url: https://example.com/
logo: example-cloud.svg
enabled: true
order: 10
placements: [article-sidebar]
source: 品牌授权或素材来源
---
```

把可信 SVG 放入 `src/assets/sponsors/example-cloud.svg`；`logo` 填文件名，不按 Sponsors 数组下标关联。使用 `fill="currentColor"` 或 `stroke="currentColor"`，由 `.sponsor-mark` 的主题色统一风格。缺少配置的 SVG 会让构建失败。当前仅提供文章侧栏位置；首页不显示 Sponsors。新增品牌需新建 Markdown 和对应素材，不改组件。

广告说明页的报价、组合套餐、权益、规则、联系方式统一编辑 `src/content/advertising/policy.md`。这不是商业排期或计费系统。

## 文章与历史目录

新文章从 [`VPS 模板`](../templates/reviews/vps.mdx) 或 [`独立服务器模板`](../templates/reviews/dedicated-server.mdx) 复制，详细用法见 [`模板说明`](../templates/reviews/README.md)。两者均使用 `format: review-markdown`，以 `reviewType: vps | dedicated` 区分。模板不在内容集合中，不会发布成文章。

`reviewType` 同时控制首页「全部 / VPS / 独立服务器」筛选、列表与文章头部标签。标签云可将类型与商家、国家组合筛选，筛选状态保存在 URL（例如 `/?type=dedicated`）。切换类型重置页码，每页仍为 20 条；分类不依赖自由填写的 `categories` / `tags`。新文章必须按实际产品填写类型，未填写时兼容为 `vps`。

文件名使用平铺 kebab-case，而公开访问路径由 `permalink` 决定。最小原生 MDX 示例：

```mdx
---
kind: review
permalink: '/reviews/example-cloud-测试记录-20261107/'
title: Example Cloud 测试记录
description: 本次实测的范围与条件。
vendor: Example Cloud
country: US
location: 美国
geo:
  city: 洛杉矶
  latitude: 34.0522
  longitude: -118.2437
publishedAt: '2026-11-07'
testedAt: '2026-11-07'
draft: false
---

import BenchmarkTerminal from '../../components/mdx/BenchmarkTerminal.astro';

## 配置

<BenchmarkTerminal title="实测核心" output="按实际结果填写" />

在这里写真实测评正文与证据。
```

日期要加引号，避免 YAML 将其解析为日期对象。`draft: true` 从目录、文章路径、RSS、sitemap 和旧 URL 映射中排除。缺国家信息时 `country: ''`，标签显示未标注，不猜测地区。

提交后 GitHub 的 `Content validation` 工作流会检查文章排版、Frontmatter、Markdown/MDX 语法和构建结果，草稿同样必须格式合法。可先本地运行 `npm run format:check && npm run check && npm run build`；失败时按日志中的文章路径、字段或行号修正，完整规则见 [验证指南](verification.md)。

当前不附带历史 posts。解析器仍兼容结构化 MDX 与易读 Markdown 两种格式，新文章优先使用模板；不要为展示效果重新导入旧文章。

### 易读测评格式与新文章模板

参考 `templates/reviews/vps.mdx` 或 `templates/reviews/dedicated-server.mdx`，设置 `format: review-markdown`。正文直接写 Markdown，无需 import、JSX 或 `frontmatter.review`。集合加载器解析正文，再经过原有 Zod 校验；页面复用 FullReview 和原有页签、路由组件。

```markdown
## CPU 性能测试

| 测试项目   | 测试结果   |
| ---------- | ---------- |
| 单线程测试 | 按实测填写 |
| 多线程测试 | N/A        |

## 服务解锁测试

### IPv4

#### AIGC

| 服务     | 状态       |
| -------- | ---------- |
| 示例服务 | 按实测填写 |
```

- 一级或二级标题划分原有章节；三级标题表示分组，四级标题表示检测项。沿用样本章节名，不能跳级或重复顶层章节。路由分组沿用 `路由追踪 / 中国境内目标 / 北京电信…` 等现有语义，不靠模糊猜测。
- 表头和每行列数必须一致；每条结果占一行。保留 N/A、busy、空值，不能把缺失数据当作零。单元格中的竖线写为 `\|`；字面量星号写为 `\*`。
- 正文支持段落、加粗、行内代码、显式链接、单段引用，以及单独一段的图片。图片本地恢复信息可选填 `images`。另支持代码围栏及 `/archive-assets/` 本地图片；尚未扩展列表、多段引用、引用式链接和嵌入 JSX；不支持的块会报出文件与行号，不会默默丢弃。普通 MDX 模式不受此限制。
- 历史样本的 `compatibility` 只保存章节/表格旧 ID 和锚点映射，不含测评数值。它是迁移兼容信息，日常改数据无需动它；重命名已映射标题时要同步映射键以保留旧链接。新表格自动获得稳定 ID；同一路径多表按出现次序区分，优先给各测试设置不同标题。
- `showcase` 是组件展示页的可选样本配置，不是写每篇文章的必填项。`compatibility` 也不是新内容的必填项。新文章可删掉未测章节，无需历史来源 URL；目录和页签只显示实际内容。独服拓扑、SMART、dmidecode 等分别放系统和磁盘章节的子标题下。
- 真实正文和跑分仍全部在这份 MDX 中；历史 JSON 只用于迁移对照，不参与应用加载。Markdown 正文改动会更新开发页面；静态部署仍需构建发布。

运行 `npm run verify:readable` 检查解析规则；`npm run verify:markdown -- test-results/readable-mdx` 检查真实正文改动能否联动文章及组件展示页。后者会临时修改内容，结束后恢复，运行时暂停其他内容编辑。

只有目录信息时使用 `kind: archive-reference` 并提供 `archiveSnapshot`、元数据和证据路径。这类条目可在首页和标签云查找，但不生成虚构的本地全文、RSS 条目或 sitemap URL。补齐全文后改为 `review`。

## 组件展示页与检查

`showcase` 在文章内选择规格卡、终端摘要、路由和优惠样本。路由用 `tableId` 引用同篇文章的表格，修改原表即同步 UI Kit；不能引用其他 JSON。终端样本来自文章的 `showcase.terminal`。不要把真实规格、优惠码或跑分写回 `.astro`。

修改后运行 `npm run check && npm run build`。结构变化再运行 `npm run verify:markdown`；添加文章可运行 `npm run verify:pipeline`。它们会临时改动测试内容并在结束时恢复，执行期间暂停其他内容编辑。
