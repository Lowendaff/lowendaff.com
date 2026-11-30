# Product

## Platform

web

## Users

面向中文 VPS 与独立服务器购买者、运维工程师与技术爱好者。读者通过真实测试记录了解硬件性能、IP 质量、流媒体解锁、网络带宽与回程路由，判断某个地区、商家和机型是否适合自己的需求。

## Product Purpose

LowEndAFF：我们评测全世界，让每一次选择都有依据。

产品帮助读者找到相关测试、理解实测证据，并据此选型。测试证据优先，赞助与 Affiliate 是商业支持；购买入口不能代替客观测试内容。

## Positioning

以可核验的结构化硬件参数、跑分基准、流媒体检测与脱敏回程路由支撑测试记录。结果对应具体机器与测试日期，不将单次实测表述为商家的长期承诺，不虚构性能、价格或覆盖范围。

## Operating Context

- 读者在桌面与移动端浏览测试记录，通过类型（全部 / VPS / 独立服务器）、奇葩小国、商家/国家聚合页、星云标签云与 3D 测评地球发现内容。
- 新测评优先由 `lowendaff-bench` JSON 报告经 `npm run review:import` 合成标准 `.mdx` 与脱敏 BGP SVG（亦可从 `templates/reviews/` 手工创建）；通过格式、Schema、固定链接与构建门禁后发布。
- 站点使用 Astro 7、Content Collections、MDX、Tailwind CSS v4 与 ECharts 6；静态正文优先，按需渐进增强。
- GitHub Actions 构建静态产物，经签名 Webhook 原子发布到 1Panel / OpenResty；服务器无需安装 Node.js 或 npm。

## Capabilities and Constraints

- VPS 与独立服务器通过 `reviewType: vps | dedicated` 严格隔离视角；客观缺测章节通过 `omittedSections` 显式声明，不为凑齐模板编造数据。
- 测评来自 `src/content/posts/*.mdx`，经 Zod 与集合查询渲染；页面和组件不硬编码真实商家或跑分数据。
- 每篇文章（包括草稿）必须提供城市与真实经纬度；`/map/` 3D 地球只展示已发布记录，禁止猜测坐标。
- 主导航固定为「首页、奇葩小国、测评地图、标签云、广告」，顶栏右侧提供全站标题搜索面板（`⌘K` / `/` 仅匹配当前语言文章标题并直达对应页面）；首页每页 20 条记录，支持同一商家多篇置顶时前端随机抽取 1 篇置顶。
- 首页轮播、首页精选、文章头部、文章尾部和文章侧栏各自读取独立 Markdown 集合；Sponsors 名录单独维护，仅在文章侧栏展示。
- 测评使用 `/reviews/{规范化中文标题}-{测试日期YYYYMMDD}/`（保留末尾 `/`），已发布非草稿地址永久冻结；全站不引入旧站 URL 兼容或 301 跳转。
- 不自动恢复已撤下历史文章，不发布模板占位内容；空文章集合仍须正常构建。

## Brand Commitments

- 名称为 LowEndAFF，标语为“我们评测全世界，让每一次选择都有依据。”，头像沿用 Lowendaff 品牌资产。
- 使用轻松、亲近且直接的中文，保留独立技术手记的温度；测试事实保持严谨，不混入调试或迁移说明。
- 采用 Notion 暖纸 / 深墨编辑室视觉系统（详见 `DESIGN.md`），默认跟随系统并保留三档主题切换，国家标识统一使用矢量 SVG 国旗。
- 保留真实测试与更新日期、Affiliate 推广披露和客观缺测说明。

## Evidence on Hand

- `src/content/posts/*.mdx` 与 `public/archive-assets/` 保存已发布的实测文章与脱敏 BGP 拓扑图。
- `schemas/bench/` 保存 `lowendaff-bench` 官方 JSON Schema，`templates/reviews/` 提供手工写作模板。
- `src/content/ads/`、`src/content/sponsors/`、`src/content/advertising/` 保存五处广告位、赞助商与合作政策。
- `docs/` 保存内容维护、统计、搜索引擎、Git Hook、部署与验证规范。

## Product Principles

1. 证据先于结论：保留真实读数、测试日期和客观缺测信息，严格区分实测数据与主观评价。
2. 阅读先于转化：让读者先看清硬件、IP 与线路表现，再自行决定是否购买。
