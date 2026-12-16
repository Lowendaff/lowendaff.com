# 验证指南

## 常规检查

使用锁文件安装依赖：`bun install --frozen-lockfile`。提交前或修改核心逻辑后串行运行：

```sh
bun run format:check
bun run urls:check
bun run verify:urls
bun run verify:hooks
bun run verify:map
bun run verify:types
bun run check
PUBLIC_SITE_INDEXABLE=true bun run build
PUBLIC_SITE_INDEXABLE=true bun run verify:release
bun run build
bun run verify:release
bun run verify:readable
bun run verify:bench
bun run verify:seo
bun run verify:indexnow
bun run verify:analytics
bun run verify:fonts
```

- `verify:release` 检查 SEO 元数据、JSON-LD、RSS、Sitemap、默认 OG PNG 卡片，并断言不生成静态跳转页、`_redirects`、旧 `/feed/` 路由或已撤下历史文章页面。
- `verify:readable` 验证易读 Markdown 表格、段落、流媒体解锁图标/国旗映射、`isExoticPost` 44 个奇葩小国代码判定、哔哩哔哩嵌入与非法输入拦截。
- `verify:bench` 校验 `schemas/bench/*.schema.json` 官方 JSON Schema、`lowendaff-bench`（`v0.1.7+`，向下兼容 `v0.1.2`–`v0.1.6`）VPS 与独立服务器报告导入、IP/SVG 强制脱敏及未知插件报错保护。
- 修改两类文章模板、内容集合加载器或商业内容结构时，额外按顺序运行 `bun run verify:templates`、`bun run verify:markdown` 与 `bun run verify:pipeline`。它们在隔离临时工作区注入合成夹具验证，切勿与其他构建或格式检查并行运行。
- 修改部署程序时额外执行 `python3 -m unittest discover -s tests/deployment -v`。

## GitHub CI 文章检查

工作流 `.github/workflows/content-validation.yml` 在每次 push、PR 及手工触发时运行，检查名为 `Article format and build`：

1. Bun 1.4.5 + `bun install --frozen-lockfile` 安装锁定依赖。
2. `format:check`、`urls:check`、`verify:urls`、`verify:map`、`check` 与正式 `build` 校验全部源码及 `src/content/posts/*.mdx`（含草稿）。
3. `verify:release`、`verify:readable`、`verify:bench`、`verify:seo`、`verify:analytics`、`verify:indexnow`、`verify:fonts`、`verify:hooks`、`verify:pipeline`、`verify:templates` 与 `tests/deployment` 全量通过后，确认工作区无残留文件，再生成部署清单并上传 `main` 静态产物。

## 字体构建验证

`bun run verify:fonts` 验证内容字符集增删、完整字体回退、可变字重与原始许可元信息保留。构建期字体优化由 `scripts/site-font-subsets.mjs` 执行，源码更新后重新构建会自动生成新的内容哈希资源；开发服务器使用原字体。生成目录 `.astro/font-subsets/` 不提交，OFL 许可位于 `public/fonts/OFL-NotoSansSC.txt`。
