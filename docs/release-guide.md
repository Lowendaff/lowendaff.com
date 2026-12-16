# 本地构建与发布说明

## 默认预览

`bun install --frozen-lockfile && bun run check && bun run build` 生成 `dist/`。默认 `PUBLIC_SITE_INDEXABLE=false`：页面 `noindex`、`robots.txt` 禁止抓取、`sitemap.xml` 为空。不能自动恢复已撤下历史文章或导入模板占位内容。

当前服务器通过 GitHub Actions 构建产物与 `adnanh/webhook` 部署，操作见 `deployment.md`。服务器不安装 Node/Bun。`main` 的成功构建会自动发布，PR 不发布。

`bun run preview -- --port 4323` 查看构建结果。

## 生产发布前

1. 确认 `astro.config.mjs` 的 `site` 是实际域名（`https://lowendaff.com`）。
2. 核验商业信息、Affiliate 披露与本地配图完整性。
3. 正式收录使用 GitHub 仓库变量 `SITE_INDEXABLE=true`，配合服务器服务环境 `LOWENDAFF_SITE_INDEXABLE=true`（步骤见 `deployment.md`）。本地 `PUBLIC_SITE_INDEXABLE=true bun run build` 只生成静态文件，不会触发部署。
4. 通过 `main` 的成功 CI 产物发布。Markdown 修改后重新构建；无运行时 CMS、数据库或远程广告请求。
5. 核验实际 HTTP 状态、TLS、缓存和 `https://lowendaff.com/deployment.json` 中的提交哈希。

## 路由范围

`/sitemap.xml` 自动列出首页、奇葩小国、广告页、类型/国家/商家聚合页和已发布本地测评；有本地测评才列出标签页与地图页。文章日期来自 `updatedAt` / `publishedAt`；静态页面不编造更新时间。草稿、筛选参数与站外引用不进入 Sitemap。`/llms.txt`、`/llms-full.txt` 与 `/ai/reviews/[id].md` 提供 AI 友好阅读端点，正文 HTML 仍是完整内容来源。

新站不实施旧文章网址迁移，不添加旧站 HTTP 301、静态跳转页或 `_redirects`，RSS 仅提供 `/rss.xml`。

## 调试脚本防护

Figma 捕获脚本仅在开发模式且 `PUBLIC_FIGMA_CAPTURE=true` 时输出；生产构建验证脚本 `bun run verify:release` 会强制断言其不存在。构建产物、测试输出和本机工具配置不纳入 Git。
