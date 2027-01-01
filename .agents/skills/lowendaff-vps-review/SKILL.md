---
name: lowendaff-vps-review
description:
  Import, author, refine, preview, validate, and publish standardized VPS
  / virtual machine / container benchmark review posts on LowEndAFF (lowendaff_ui)
  from lowendaff-bench (v0.1.7+ / v0.1.8+, backward-compatible with v0.1.2–v0.1.6) JSON reports. Use
  ONLY for VPS / 云主机 / 虚拟机 / 容器 reviews (reviewType=vps), never for bare-metal Dedicated
  Servers (use lowendaff-dedicated-review instead). Triggers when the user provides
  a VPS benchmark JSON report, multi-tier VPS plans, affiliate links, Residential IP / Native IP / Premium Network classification, or VPS verdicts
  (VPS 测试记录、云主机测评、官网实际套餐/产品线命名核验、套餐表格、%st/%si 折线图、原生 IP/广播 IP 权威核验、家宽 residentialIp 人工核验、多源地理位置对照、原生/DNS 流媒体解锁、TCP 延迟测试、三网回程路由).
tags:
  - lowendaff
  - vps
  - cloud
  - benchmark
  - astro
  - review
---

# LowEndAFF VPS 测评导入与发布指南

将 `lowendaff-bench`（`v0.1.7+` / `v0.1.8+`，向下兼容 `v0.1.2`–`v0.1.6`）在虚拟机或容器环境生成的 `--format json` 报告（符合 `schemas/bench/lowendaff-bench-vps.schema.json` 15 插件定义与 `schemas/bench/lowendaff-bench-report.schema.json`）与套餐/评价信息合成为 `reviewType: 'vps'` 标准 `.mdx` 测评文章及脱敏 BGP SVG。

> **类型边界**：本 Skill 仅处理 **VPS / 云主机 / 容器**（`system.platform.kind` 为 `vm` 或 `container`，`sockets`、`cores`、`raid`、`rotational` 恒为 `null`）。若报告 `system.platform.kind === "dedicated"` 或用户明确为物理裸机/独立服务器，必须切换使用 `lowendaff-dedicated-review`。

## 1. VPS 信息采集与发布前必核项

收到 JSON 报告或商家素材后，先从报告提取客观虚拟化/时间字段，再核对以下社论参数（缺项或存疑时先向用户确认，**切勿猜测坐标或擅自冻结标题**）：

1. **标题与固定链接（极其关键）**：
   - 标准格式：`{Vendor} {地区} {官网实际产品线/套餐名} VPS 测试记录`（如 `GoMami 香港 HKG.Turin VPS 测试记录`、`NNC 日本东京 TYO LITE VPS 测试记录`、`Zouter 日本东京 JP BGP Global - Standard VPS 测试记录`、`Melbicom 阿联酋富查伊拉 KVM-1-FJR VPS 测试记录`）；若官网套餐名本身已以 `VPS ` 开头（如 `VPS Micro`、`VPS S`、`VPS I`、`VPS 1 v26`），写 `{Vendor} {地区} {VPS 套餐名} 测试记录`（如 `AVS ISP 阿尔巴尼亚地拉那 VPS Micro 测试记录`），英文对应写 `{Vendor} {City[, Country]} {VPS Plan} Benchmark Review`，避免出现 `VPS ... VPS` 叠词。
   - **官网实际产品线 / 套餐命名核验铁律（必查官网下单页，严禁凭印象简写或混用）**：
     - 拟定 `title` 与 `en.title` 前，**必须**对照商家官网订购页、Deploy 控制台或商品分组 API 核实真实在售命名。标题不仅在首次 `draft: false` 发布时永久冻结 URL，还会由 `src/lib/vendor-hub-summary.ts` 的 `extractSeriesLabel()` 自动提取 `seriesLabel` 展示在商家聚合页（`/vendors/{slug}/`）、国家聚合页（`/countries/{code}/`）、`/vps/` 及各专题对比表中：
       1. **多产品线 / 多区域分组商家保留完整官方系列标识**：严禁擅自截断区域前缀或子系列后缀——例如 NNC 必须写完整分组名 `TYO STD` / `TYO LITE` / `LAX LITE` / `LAX PRO` / `SG LITE` / `TW LITE`（严禁简写为裸 `STD` 或 `LITE`）；Zouter 必须写明子系列 `JP BGP Global - Standard` / `HK BGP Global - Standard`（以区分同区的 `Plus` / `Performance` / `Storage`）；Evoxt 多城同系产品统一按官网命名写 `Premium Network`（严禁同一商家混出 `Premium` 与 `Malaysia Premium` 等不一致写法）；DMIT 写完整系列如 `LAX.AS3.Pro` / `LAX.AS3.T1`；RackGenius 写 `Value KVM`、Lazco 写 `Compute`、IP ServerOne 写 `NovaCloud`、NetFront 写 `Zone C SSD`。
       2. **无独立系列名的单系列商城填实测套餐 / SKU 名**：当商家某地区商城未划分多条子产品线、仅按档位或 SKU 命名时，标题应写入**实际测试的具体套餐名 / SKU**（如 Melbicom `KVM-1-FJR`、AVS ISP `VPS Micro`、Astra Cloud / Datascale `Nano`、CCIHosting `VPS S`、LinkData `LS 2x4`、MetroVPS `Cloud Mastery`、Servitro `$1 Server`、VIAFACIL `VPS 1 v26`、Nexroute `Lite`）。仅当商家全站为无套餐名的纯弹性自定义滑块计费（如 MAXKO Hosting 萨拉热窝）或无型号历史测试机时，才省略套餐名字段。
       3. **`extractSeriesLabel()` 提取对齐与防城市重复契约**：`extractSeriesLabel()` 依次剥离 `{vendor}`、末尾 `(?:VPS\s*)?(?:Benchmark Review|Server Benchmark Review|测试记录|测评记录|实测记录)` 及开头的 `{location}` / `{city}`，仅当剩余字符串长度在 **`1–26` 字符**内时作为聚合表 `seriesLabel` 徽标（超出 `26` 字符会被忽略）。中文 `title` 中紧跟 `{Vendor}` 的 `{地区}` 用词须与 Frontmatter `location` 对齐（如 `location: '波黑萨拉热窝'` 则标题写 `波黑萨拉热窝` 而非全称 `波斯尼亚和黑塞哥维那萨拉热窝`）；英文 `en.title` 中紧跟 `{Vendor}` 的地区前缀必须严格采用与 `en.location` 一致的 **`City, Country` 顺序**（如 `Melbicom Fujairah, UAE KVM-1-FJR VPS Benchmark Review`，**严禁**倒写成 `UAE Fujairah`，否则城市名无法被剥离而在对比表出现 `Fujairah Fujairah KVM-1-FJR` 重复）；若官方套餐名已自带英文城市前缀（如 `Taipei Premium`、`Amsterdam Premium`），英文标题直接写 `TCSCloud Taipei Premium VPS Benchmark Review` 以免城市名重复。
   - **输入法错别字检查**：一旦以 `draft: false` 提交，`/reviews/{规范化中文标题}-{测试日期YYYYMMDD}/` 即被 CI 永久冻结且全站禁止 301/别名跳转。若发现疑似拼音误输（如“香港”误输为“相关”），必须在生成正式链接前确认修正。
   - **已发布文章重跑更新与标题修订规则**：若对已上线的 `draft: false` 测评重跑新版 `lowendaff-bench` 更新数据，必须在 `editorial.json` 中显式锁定原 `permalink` 与原 `publishedAt`，并增补 `updatedAt: 'YYYY-MM-DD'`，绝不可因 `testedAt` 日期变化而改动已冻结 URL；若仅统一或修正已上线文章的套餐命名，**只能修改 `title` 与 `en.title`，绝对禁止改动已冻结的 `permalink` 与 `en.permalink`**。
   - **国旗与产品 Emoji 规则**：标题中不写国旗 Emoji（页头与列表由 `country` 自动渲染 `@iconify-json/flagpack` 矢量国旗）；套餐名称或特性中的产品标识 Emoji（如 `🌋HKG.Turin.Mini`、`Windows-ready ⊞`）**必须完整保留**。
   - **商家命名与全量商家聚合页契约（`/vendors/{slug}/` 与 `/en/vendors/{slug}/`）**：全站对所有拥有 `≥ 1` 篇已发布测评的商家自动生成双语商家聚合页（`MIN_VENDOR_HUB_POSTS = 1`）。`vendor` 大小写与简繁体必须与仓库同商家既有文章严格一致（如 `筋斗雲`、`MEJIRO Network`、`Evoxt`）；纯中文商家名若需纯 ASCII 英文品牌名与聚合页 slug，须在 `src/lib/i18n.ts` 的 `VENDOR_EN_NAMES` 注册（如 `物语云: 'WuyuIDC'`、`筋斗雲: 'Nimbus'`）。
   - **双语 SEO 标题与全站统一 SERP 摘要门禁（`description` / `en.title` / `en.description`）**：
     - `en.title` 须自然包含商家名、城市/系列与 `VPS Benchmark Review`。
     - **中文 `description` 硬门禁**：控制在 **`95–135` 字符（Schema 构建期硬上限 `≤ 140` 字符）**，直起 `{Vendor} {地区} {系列/套餐} 实测（{价格}）：{CPU/%st/4K IOPS}，{RIR 原生/广播或家宽属性 + 25端口/解锁}，{普通家庭带宽三网回程结论}。`——**严禁**以 `实测机器为`、`实测机型为` 等冗长套话开头，**严禁**带 `下文记录 CPU 八项基准……` 目录废话。
     - **英文 `en.description` 硬门禁**：控制在 **`120–155` 字符（Schema 构建期硬上限 `≤ 160` 字符）** 防 Google SERP 截断，直起 `{Vendor} {City} {Plan} ({Price}): {CPU/%st/4K IOPS}, {RIR IP tier & unlocks}, {China return route}.`——**严禁**以 `Hands-on benchmark of ...`、`Benchmark review of ...`、`Updated lowendaff-bench ...` 等低信息密度抬头起句。
     - **全站统一适用与冻结 URL 铁律**：无论是新发测评、重测更新还是历史存量文章统一巡检，**全站所有已发布文章均须统一满足**上述双语摘要长度上限与跨境回程判定口径（必须以发往 `163/169/CMNET` 普通家庭带宽探针的真实回程为准，严禁把专属 `CN2/9929/CMIN2` 探针命中或境外 `CUG AS10099 -> AS4837` / `CTGNet AS23764 -> AS4134` 泛写为三网精品回程）；润色已发布文章的标题、摘要或评价时，**严禁改动已冻结的 `permalink` 与 `en.permalink`**。
2. **地理位置与 3D 地球坐标（必填，禁止自动猜测）**：
   - `country`：两位大写 ISO 代码（如 `HK`、`JP`、`US`、`SG`、`DE`）。
   - `location`：机房地区中文名（如 `香港`、`东京`）。
   - `geo`：`{ city, latitude, longitude }`。同城文章必须复用仓库内既有城市标准名称与经纬度（如香港 `22.27832, 114.17469`），确保 `/map/` 城市聚合一致。
3. **时间、置顶、奇葩小国与 `residentialIp`（家宽 VPS 显式分类）字段**：
   - `testedAt`：取报告测试时间并标注时区（如 `'2026-11-26 23:56 CST'`），新文章首次生成时决定 URL 末尾 `YYYYMMDD`。
   - `publishedAt`：首次发布日期 `'YYYY-MM-DD'`（禁止使用构建时动态时间）；后续重测更新时额外填写 `updatedAt`。
   - `pinned`（可选布尔）：需置顶展示时设 `pinned: true`。前端按商家（`vendor`）去重随机抽取每家 1 篇置顶文乱序排在列表首位，同一商家其余置顶文自动回落至常规日期流并隐藏置顶徽标。
   - `exotic`（可选布尔）：默认无需手工填写，`src/lib/exotic.ts` 严格按《奇葩小国》正篇覆盖的 44 个国家/地区代码自动归入 `/exotic/`；仅在跨区机房或特殊专题需强制纳入/排除时显式声明。
   - **`residentialIp`（可选布尔，默认不填，严禁按风控库字段自动猜测）**：驱动双语 **`Residential IP VPS`（`/residential-ip-vps/` 与 `/en/residential-ip-vps/`）** 专题分类。
     - **人工核验准入红线**：**仅当**核实商家母公司或实际接入上游为真实家庭光纤宽带（FTTH）、有线电视或本地居民宽带接入网 ISP，且实例直接共享该家宽自治域或真实居民接入地址池（如乌克兰利沃夫本土 FTTH/有线电视运营商 PC Astra-net `AS49824` 直营的 Astra Cloud），并经用户明确确认时，才显式设置 `residentialIp: true`。
     - **严禁误判的三大伪信号**：① 商业风控库未命中 `机房属性（Datacenter）`（新注册 LIR 自播段或离岸机房段经常未命中，只会自动进入 `/native-ip-vps/` 的零机房标记分表，绝非家宽）；② 商业库把跨国广播段或 IDC 段误标为 `住宅宽带（Residential）` 或宽带商 `org`（典型反例：印度根段由云商自有 AS 在香港 IDC 广播，却被部分商业库标为 `HKBN / Residential`）；③ 本土商企专线 ISP 自营 IDC（如 NetFront `AS4658`）或独立登记在主机商名下、仅借家宽运营商代播上联且命中 `Datacenter` 的商业段。
     - **术语隔离铁律（`Native IP` ≠ `Residential IP`）**：未设置 `residentialIp: true` 的常规机房原籍地址，中英文标题、摘要、评价与标签统一称作 **`原生 IP` / `Native IP`**（由 `src/lib/feature-hubs.ts` 自动聚合至 `/native-ip-vps/` 与 `/en/native-ip-vps/`），**严禁**泛写为 `Residential IP` / `Residential VPS`。
   - **`bgpSession`（可选布尔，默认不填，人工核实准入，严禁按标签或促销备注自动猜测）**：驱动双语 **`BGP Session VPS`（`/bgp-vps/` 与 `/en/bgp-vps/`）** 专题分类。**仅当**核实商家常规在售套餐明确提供 BGP Session 开通方式（控制台自助或结账附加项，非过期限时闪购手工赠品或未公开开通流程的隐藏定制项）并经用户明确确认时，才显式设置 `bgpSession: true`。
   - **`storageVps`（可选布尔，默认不填，人工核实准入，严禁按套餐表最高容量或常规 NVMe 盘自动归入）**：驱动双语 **`存储型与大盘鸡 VPS`（`/storage-vps/` 与 `/en/storage-vps/`）** 专题分类。**仅当**实测样机本身即为实际交付并测试大容量数据盘的专项存储型 / 大盘鸡产品线（如 ServaRica 双盘按天扩容 Storage VPS），并经用户明确确认时，才显式设置 `storageVps: true`；仅在套餐表中附列高配大盘档位但实测机为常规小盘或常规建站 NVMe 的文章一律不填。
   - **`triCarrierPremium`（可选布尔，默认不填，人工核实准入，严禁自动猜测）**：当机型实测跨境中间跳被屏蔽为 `*` 导致跳点分类器无法显式提取 `CN2 / AS9929 / CMIN2`，但经人工核实并由用户明确指定归入双语 **`Premium Network VPS`（`/premium-network-vps/` 与 `/en/premium-network-vps/`）** 的「三网精品回程机型」时，才显式设置 `triCarrierPremium: true`（不改动既有自动跳点判定规则）。
   - **`leasedLine`（可选结构化对象，专线 VPS 必填，驱动 `/leased-line-vps/` 与 `/en/leased-line-vps/` 专题页）**：
     - 适用于 **IEPL、IPLC 与上云互联 IX 等跨境专线 VPS**（测机时使用 `--skip network.taier --tcping-groups global --trace-groups services,international --no-trace-tcp` 关闭大陆公网直连项，并在 SSH 预检阶段顺手实测端内延迟 `internalRttMs`；手工模板见 `templates/reviews/leased-line-vps.mdx`）。
     - **国家与坐标归属**：`country` 与 `geo` 统一按**海外出口落地城市**（如广港填 `HK` 香港、沪日填 `JP` 东京）填写，与实测出口 IP、ASN 与流媒体解锁地一致。
     - **结构与校验契约**：
       - `kind`: `'iepl' | 'iplc' | 'ix'`
       - `access`: `'direct'`（普通可直连入口，可在 `accessNote` 写明全国直连或绑定单省白名单）或 `'cloud-front'`（需国内云厂商前置，**必填 `frontProviders` 数组**列明支持的云厂，如 `['阿里云', '腾讯云', '华为云', '火山引擎']`）
       - `entryCity` / `exitCity`: 出入口城市（如 `'广州'` / `'香港'`），`internalRttMs` 填预检实测端内延迟（如 `2.1`），按需填写 `ipDelivery`（如 `'双端独享 IPv4'`）、`kycRequired`、`exitOutboundOnly`（海外出口是否只出不进）。
       - **严禁泄露入口与跳板 IP**：`leasedLine`（及 `en.leasedLine`）和正文严禁包含任何真实或半掩码 IPv4/IPv6 地址、NAT 映射端口号或云厂跳板机 IP（Schema 构建期自动扫描拦截）；`## 评` 首段须直接挑明“家宽能否直连 vs 必须自备哪些云厂前置机”以及实名认证和海外出口只出不进限制。
4. **VPS 多档位购买表格（`## 买`）与聚合摘要字段（`price` / `terms`）**：
   - **`price` / `en.price` 与 `terms` / `en.terms`（推荐必填，除非用户要求隐藏价格）**：商家聚合页（`src/lib/vendor-hub-summary.ts`）与三大对比专题页（`Residential IP VPS`、`Native IP VPS`、`Premium Network VPS`）直接从 Frontmatter 提取起步价（支持 `$`、`€`、`£`、`NT$`、`HK$`、`UAH`、`MYR` 等及 `/月`、`/年`、`/小时`）与购买须知（流量计费方向、超量限速/停机策略、KYC 等级、退款门槛、付款通道及官方 Telegram 频道/Looking Glass/ToS）。
   - **紧凑 6 列横向表（`plans`，VPS 首选）**：
     - 将流量配额与端口速率合并写入 `traffic`（如 `'1000GB @ 2Gbps'`、`'2000GB @ 2.5Gbps'`，**`@` 两侧保留空格**，避免外部 GFM/系统将 `@2.5Gbps` 等带小数点速率误识别为邮箱），省略 `port`，保持清爽的 6 列表头：`套餐 | CPU | 内存 | 硬盘 | 流量 | 购买`，确保 `1440px` 桌面端单行不换行、零横向溢出。
     - 若全系共享同一线路特性（如全系 `China Mainland Optimized Pro`），省略 `features` 列，改在 `## 评` 中集中强调，避免表格过宽；高档位专属特性（如 `Pro / Ultra 支持 Windows-ready ⊞`）同样写入 `## 评`。
     - 未提供价格或用户要求不透露价格时，在 Frontmatter、`plans`、`description` 与 `## 评` 中全部省略价格字样；每行 `url` 自动渲染为带 `rel="noopener noreferrer sponsored"`（当 `affiliate: true` 或匹配 `purchaseUrl` 时）的 `[立即购买](url)` 链接，顶层 `purchaseUrl` 指向实测档位或入门档位链接。
     - 仅在单 SKU 特价机无阶梯档位时才使用双列纵向 `offer`。
   - **推广披露与售罄提示**：链接含 `aff` 参数时设置 `"affiliate": true`，导入器自动追加标准披露语：`这是推广链接，通过该链接购买，本站可能获得佣金。`；若活动款暂时缺货，可在 `planNotes` 或 `offer.notes` 说明补货渠道。
5. **VPS 作者评价（`## 评`、Frontmatter `verdict` 与英文 `en.verdict` / `en.verdictMarkdown`）**：
   - `verdict` / `en.verdict`：1 句话精炼结论（写入 Frontmatter）。
   - `verdictParagraphs` / `en.verdictParagraphs`：多段正文数组，渲染在 `## 评` 与英文 `en.verdictMarkdown` 下（前端包装为 Notion 暖纸/深墨 `作者评价` / `Author's Verdict` Callout 卡片）。
   - **VPS 评价必提维度**：
     - 宿主机处理器代际、vCPU 算力与运行期间宿主机争抢（`%st` steal）及高带宽软中断（`%si` softirq）表现；
     - **IPv4 / IPv6 原生或广播真实属性**（须经下方第 6 项 RIPEstat 顶层分配记录核验，严禁盲信测试脚本原始输出）、欺诈评分、25 端口连通性与流媒体解锁；
     - 中国大陆优化线路详情、是否支持后台自主切换线路（如 `CN2 GIA / 163PP`）及延迟特点；
     - **流量计费方向**（如 `流量以出方向计算` 或 `双向计费`）、自动备份策略（如每日整机备份至 AWS S3）与性价比优缺点。
   - **强制 `shuorenhua-server-review` + `shuorenhua` 双语评价审校步骤（必跑）**：
     - 起草或改写中英文作者评价（`verdict`、`verdictParagraphs` / `## 评`、`en.verdict`、`en.verdictParagraphs` / `en.verdictMarkdown`）时，**必须同时加载并遵循 `shuorenhua-server-review`（说人话评论服务器）与 `shuorenhua`（通用去 AI 味保真审稿）两个 Skill**（本机 `~/.agents/skills/{shuorenhua-server-review,shuorenhua}/SKILL.md` 或 OpenViking `viking://~/skills/{shuorenhua-server-review,shuorenhua}/SKILL.md`）：
       1. **一意一段、严禁长段堆砌（硬红线）**：按「商家定位 / CPU 与宿主机负载 / 磁盘 I/O / IP 与解锁 / 公网带宽 / 三网回程 / 条款与选购建议」拆成 **5–8 个短自然段**；**中文单段控制在 80–220 字（硬上限 ≤ 250 字），英文单段控制在 40–100 词（硬上限 ≤ 120 词）**，严禁把多个维度挤成五六百字密文。
       2. **技术克制与零臆测**：路由表中间跳 `*` 只能写「中间跳未响应（`*`）」，无抓包/官方封装证据时**严禁**写成「隧道 / tunnel / MPLS 隐藏」；引用路由跳点城市时严核真实行政区划（如 `河北廊坊`，严禁拼成 `北京廊坊`）；三网分网说明普通直连（`163 AS4134` / `4837` / `CMI AS58453`）与商业优化（`CN2 GIA AS4809 59.43.*` / 接境内 `59.43.*` 的 `CTGNet AS23764` / `163PP` / `CUII AS9929 218.105.*` / `CMIN2 AS58807`）及中转建议。严格区分**境外子公司仅国际网**与**境内骨干网**：例如联通国际 `CUG`（`AS10099`）与电信国际 `CTGNet`（`AS23764`）均为仅国际网络，若 `AS10099` 入境后交接给 `219.158.* / AS4837` 只能判为普通 `4837` 直连、绝不可虚标为 `9929`；`59.43.*` 跳点常不回显公开 ASN（显示 `*`），须按 `59.43.*` 前缀及在核心层过跨境口前切入（`CN2 GIA`）识别；移动则固定为境内 `CMNET`（`AS9808`）对接境外 `CMI`（`AS58453`）或 `CMIN2`（`AS58807`）。同时严守访问优化边界：**① 去回程控制权不对称**（服务器侧 `lowendaff-bench` 实测的是由机房决定的**回程**，无国内正向探针实证严禁断言“双程精品”）；**② 单网精品 ≠ 三网通畅**（单网优化机在其他两网直连时会受国内跨网 IXP 交换瓶颈制约，必须分网给结论）。判定某方向是否走商业精品回程（自动驱动 `/premium-network-vps/` 与 `/en/premium-network-vps/` `Premium Network VPS` 对比页）必须以**发往北上广普通家庭带宽常规探针（电信 163、联通 169、移动 CMNET）**的回程路径为准（单看发往 CN2/9929/CMIN2 专属探针最后一跳命中目标端 AS 不算优化线）；中文统一用 **「普通家庭带宽」** 指代 163/169/CMNET 常规宽带目标（禁用「居民宽带」，英文用 `standard home broadband targets`，避免与 `Residential IP` 概念混淆）。
       3. **平实克制用词、去 AI 八股与生硬译词/怪词**：禁用 `顶层分配账本`（改用 `RIR 顶层分配记录` / `RIR top-level allocation records`）、`GreyNoise 无噪声 / 扫描噪声`（改用 `GreyNoise 未见扫描记录` / `no mass-scanning activity recorded on GreyNoise`）、`路数`、`露头`、`直落`、`妥妥的`、`千万别碰`、`老实配中转`、`残废`、`杀手锏` 等生硬直译词、歧义词或油滑黑话，同时拆掉段首公文总结帽与 `值得注意的是`、`流媒体方面，`、`Notably,`、`standout highlight` 等 AI 路标词。英文版使用地道运维表达（`host node`、`China-optimized VPS`、`exit node`、`relay through`），严禁出现任何汉字或中文全角标点。
       4. **100% 事实与解析器门禁**：完整保留实测数值、硬件型号、ASN（`AS...`）、脱敏 IP、RIR 与原生/广播判定、欺诈评分、25 端口、解锁结果、价格/条款/安全提醒及独立图片/Bilibili 视频行；仅使用普通段落、加粗、斜体、行内代码、显式链接、单段引用与独立图片/视频行（禁用列表与 HTML）。
6. **原生 IP 与广播 IP 权威核验（导入前后必跑，严禁盲信脚本结论）**：
   - **核心判定铁律（三维交叉核验 `Reg` × `DC` × `Geo`）**：
     1. **权威顶层注册国 `Reg`**：只能取自五大 RIR 官方 `delegated-*-extended-latest` 顶层分配记录（通过 RIPEstat `rir-stats-country` 查询父级分配块），**绝不采信**最长前缀子对象（`ASSIGNED` / `SUB-ALLOCATED` / `ALLOCATED NON-PORTABLE` / IPXO 租用子段）中客户自填的 `country:` 字段。
     2. **服务器实际物理机房国家 `DC`**：机器真实落地的物理国家代码（即 Frontmatter `country`）。
     3. **多源商业地理库共识 `Geo`**：`v0.1.7+` 由 `ip.quality.geolocation` 独立列出 5 家定位源（`IPinfo`、`Cloudflare`、`IPWHOIS`、`DB-IP`、`ipapi.is`；旧版 `v0.1.4`–`v0.1.6` 为汇总投票字段）。
   - **`v0.1.7+` 采集端架构与导入器派生机制**：
     - `lowendaff-bench v0.1.7+` 移除了采集端主观 `origin` 字段，直接查询 RIPEstat `rir-stats-country` 输出顶层 `rir` + `registered_country`（回退 `whois` 时自动过滤客户子段 `ASSIGNED PA` / `SUB-ALLOCATED PA`）及 5 源 `geolocation[]`；`lowendaff_ui` 导入器自动聚合 5 源国家票数，结合真实物理机房国家 `editorial.country`（`DC`）派生 `原生 / 广播判定`。导入前后仍**必须**执行下方 `verify_ip_origin.py` 独立复核（防止采集时 RIPEstat 网络超时导致 `registered_country` 缺失，或双栈混合属性在正文中误写）。
   - **判定矩阵与三大常见误判陷阱**：
     - **`Reg === DC`**：判定为 **`原生 IP（{DC}）`**（若商业 GeoIP 多数票漂移至其他国家 `X !== DC`，需在 `## 评` 点明「反向定位漂移」及实际流媒体解锁分区）。
     - **`Reg !== DC`**：**一律判定为 `广播 IP（注册地 {Reg}，定位 {DC}）`**。
       - _陷阱 A（子段自填国家伪装）_：如美籍/澳籍/港籍母段拆出 `/23`、`/24`、`/45` 租给下游并在子对象填写机房国 `country:`，普通 WHOIS 工具会误判为原生 IP，RIPEstat `rir-stats-country` 可直接识破。
       - _陷阱 B（GeoIP 更新滞后，`Reg == Geo != DC`）_：如英国注册（`GB`）的 IPv6 在德国（`DE`）或伊拉克（`IQ`）机房宣告使用，而商业 GeoIP 尚未完成迁入更新仍投 `GB`，部分脚本因 `Reg == Geo` 会误标为 `原生 IP (GB)`——实际必须修正为 **`广播 IP（注册地 GB，定位 DE）`**（或 `定位 IQ`），保留真实 GeoIP 投票列并在正文中说明定位尚未同步。
       - _陷阱 C（双栈 `Unknown` 缺漏）_：当原报告对 IPv6 输出 `origin: "Unknown"` 或缺失 RIR/注册国时，禁止在成稿保留 `未知`，必须查明顶层分配国补齐。
   - **一键权威核验命令（内置零依赖脚本 `scripts/verify_ip_origin.py`）**：
     ```bash
     # 导入前：对着原始 report.json + editorial.json 核验双栈真实属性
     python3 .agents/skills/lowendaff-vps-review/scripts/verify_ip_origin.py \
       --report test-results/bench-import/report.json \
       --meta test-results/bench-import/editorial.json

     # 也可直接传入未脱敏 IP / CIDR 与机房国家单点核查
     python3 .agents/skills/lowendaff-vps-review/scripts/verify_ip_origin.py \
       --ip <IPv4或CIDR> --ip <IPv6或CIDR> --dc-country <两位大写国家码>
     ```
   - **全篇一致性与英文自动翻译契约**：
     - 若 `report.json` 中的 `registered_country`、`rir` 或 `origin` 与权威核验结果不一致，生成 `.mdx` 后必须同步修正 `## IP 质量检测` 表格中的 `区域互联网注册机构（RIR）`、`注册国家 / GeoIP 投票` 与 `原生 / 广播判定`。
     - `原生 / 广播判定` 单元格必须严格使用全角括号与全角逗号标准句式：**`原生 IP（XX）`** 或 **`广播 IP（注册地 XX，定位 YY）`**（`src/lib/review-i18n.ts` 依赖该精确格式自动翻译为英文页的 `Native IP (XX)` 与 `Broadcast IP (registered XX, GeoIP YY)`，格式偏差会导致 `/en/` 页面残留中文）。
     - 若全部协议栈均为广播 IP，**严禁**在 `tags` / `en.tags` 添加 `原生IP` / `Native IP`，且 `description`、`verdict`、`## 评`、`en.description`、`en.verdict`、`en.verdictMarkdown` 全文表述必须与表格完全一致；若为「IPv4 原生 + IPv6 广播」混合双栈，正文中须分别指明各栈属性，严禁笼统写成「双栈原生 IP」。

---

## 2. 编写 VPS 元数据并执行导入

将原始报告与社论 JSON 放在被 Git 忽略的 `test-results/bench-import/` 下（**严禁将临时 JSON 提交进仓库**）。

### VPS `editorial.json` 标准模板

```json
{
  "reviewType": "vps",
  "draft": true,
  "title": "GoMami 香港 HKG.Turin VPS 测试记录",
  "publishedAt": "2026-11-25",
  "testedAt": "2026-11-26 23:56 CST",
  "vendor": "GoMami",
  "country": "HK",
  "location": "香港",
  "geo": {
    "city": "香港",
    "latitude": 22.27832,
    "longitude": 114.17469
  },
  "tags": ["EPYC", "三网优化"],
  "affiliate": true,
  "purchaseUrl": "https://example.com/aff.php?aff=1&pid=14",
  "price": "$29.00 / 月起",
  "terms": "流量按出方向单向计费；支持每日整机备份至 AWS S3 及后台切换 CN2 GIA / 163PP；支持 Credit Card、Stripe Alipay 与 Crypto 付款",
  "plans": [
    {
      "name": "🌋HKG.Turin.Mini",
      "cpu": "2x vCPUs",
      "memory": "4GB",
      "disk": "100GB NVME SSD",
      "traffic": "1000GB @ 2Gbps",
      "url": "https://example.com/aff.php?aff=1&pid=14"
    },
    {
      "name": "🌋HKG.Turin.Air",
      "cpu": "4x vCPUs",
      "memory": "8GB",
      "disk": "140GB NVME SSD",
      "traffic": "2000GB @ 2Gbps",
      "url": "https://example.com/aff.php?aff=1&pid=15"
    },
    {
      "name": "🌋HKG.Turin.Pro",
      "cpu": "6x vCPUs",
      "memory": "16GB",
      "disk": "180GB NVME SSD",
      "traffic": "5000GB @ 5Gbps",
      "url": "https://example.com/aff.php?aff=1&pid=16"
    }
  ],
  "verdict": "采用 AMD 9005 CPU，算力充足，全系带中国大陆优化线路；支持每日整机备份至 AWS S3，后台可切换 CN2 GIA 或 163PP（流量以出方向计算），唯一的缺点是价格很贵。",
  "verdictParagraphs": [
    "采用 AMD 9005 CPU，算力充足，全系包含中国大陆优化线路（China Mainland Optimized Pro）。",
    "建站或其他需求都能满足（Pro 档位另支持 Windows-ready ⊞），唯一的缺点是价格很贵。",
    "支持每日整机备份到 AWS S3，保障建站数据安全。",
    "后台可切换 CN2 GIA 或 163PP，163PP 部分地区延迟低于 CN2 GIA。流量以出方向计算。"
  ],
  "en": {
    "title": "GoMami Hong Kong HKG.Turin VPS Benchmark Review",
    "description": "GoMami Hong Kong HKG.Turin VPS ($29/mo): EPYC 9575F (GB7 1941/3551), 0/100 HK Broadcast IP unlocking HK streaming, CN2 GIA/163PP & 9929/CMIN2 return.",
    "location": "Hong Kong",
    "city": "Hong Kong",
    "tags": ["EPYC", "CN2 GIA", "163PP"],
    "price": "From $29.00 / mo",
    "terms": "Outbound-only traffic metering; includes daily full-instance backups to AWS S3 and control-panel switching between CN2 GIA and 163PP; Credit Card, Stripe Alipay & Crypto accepted",
    "plans": [
      {
        "name": "🌋HKG.Turin.Mini",
        "cpu": "2x vCPUs",
        "memory": "4GB",
        "disk": "100GB NVME SSD",
        "traffic": "1000GB @ 2Gbps",
        "url": "https://example.com/aff.php?aff=1&pid=14"
      }
    ],
    "verdict": "AMD EPYC 9005 Turin VPS with selectable CN2 GIA or 163PP return routing and daily AWS S3 full-VM backups (outbound-only metering).",
    "verdictParagraphs": [
      "Running on AMD EPYC 9005 Turin cores, this instance provides strong single- and multi-core throughput with China Mainland Optimized Pro routing across all tiers.",
      "Full-VM snapshots are backed up daily to AWS S3, and the control panel switches between CN2 GIA and 163PP return paths; traffic is metered outbound-only."
    ]
  }
}
```

### 运行 `shuorenhua-server-review` + `shuorenhua` 评价审校并执行导入

在运行 `review:import` 前，先对照 `shuorenhua-server-review` 的玩家定位视角与 `shuorenhua` 的「交付前核对」逐句复查 `editorial.json` 中的 `verdict`、`verdictParagraphs`、`en.verdict` 与 `en.verdictParagraphs`（若后续直接在 `.mdx` 中补充或修订 `## 评` 与 `en.verdictMarkdown`，落盘后同样须跑一遍双技能核对）：

```bash
# 1) 先 dry-run 校验固定链接唯一性、章节完整性与缺测声明
bun run review:import -- \
  --report test-results/bench-import/report.json \
  --meta test-results/bench-import/editorial.json \
  --out src/content/posts/<slug>.mdx \
  --dry-run

# 2) 生成草稿（默认 draft: true）与 public/archive-assets/<slug>/bgp-*.svg
bun run review:import -- \
  --report test-results/bench-import/report.json \
  --meta test-results/bench-import/editorial.json \
  --out src/content/posts/<slug>.mdx \
  --overwrite

# 若用户明确要求直接正式发布，追加 --publish（设置 draft: false）
```

> **新插件与 Schema 护栏**：仓库内置 `schemas/bench/lowendaff-bench-{report,vps,dedicated}.schema.json`（全平台 17 插件 / VPS 16 插件，含可选 `network.nat`，完整兼容 `v0.1.2`–`v0.1.9` 及后续新版能力扩展）。若新版 `lowendaff-bench` 引入未知插件 ID、新结构体字段或新 CPU 子套件，`review:import` 会主动报错拒绝静默丢数据。需先更新 `schemas/bench/`、`src/lib/bench-report-import.ts`（`HANDLED_PLUGIN_IDS` / `HANDLED_CPU_SUITES`）与测试夹具，跑通 `bun run verify:bench` 后再导入。

---

## 3. VPS 专属内容契约与脱敏自检

1. **彻底脱敏核查与原生/广播 IP 门禁复核**：即使原报告 `show_ip: true`，导入器也会自动掩码本机 IP、邻居/宣告前缀、`ip.quality` 数据源备注、`network.tcping` 失败诊断与 BGP SVG。落盘后必须同时执行原始公网 IP `0` 命中检查与 RIPEstat 原生/广播一致性门禁检查：
   ```bash
   rg -F "<原始被测IPv4或IPv6前缀>" src/content/posts/<slug>.mdx public/archive-assets/<slug>/
   python3 .agents/skills/lowendaff-vps-review/scripts/verify_ip_origin.py --mdx src/content/posts/<slug>.mdx --check
   ```
2. **VPS 标准章节、`v0.1.7+` 多源地理表、`v0.1.5+` TCP 延迟与 `vm-cpu-telemetry` 门禁**：
   - 标准 10 项必检章节（`v0.1.5+`）：`系统信息`、`CPU 性能测试`、`磁盘性能测试`、`网络信息`、`IP 质量检测`、`服务解锁测试`、`网络带宽测试`、`TCP 延迟测试`、`路由追踪`、`TCP 大包回程路由`（另按实测自动附带 `BGP 透视`、`Cloudflare Speedtest`、`Apple CDN Speedtest`；`0.1.4` 及更早旧稿自动豁免 `TCP 延迟测试`，无需回改已冻结文章）。
   - **`v0.1.5+` `TCP 延迟测试`（`network.tcping`，网络检测 → `TCP 延迟` 独立页签）**：按 `IPv4` / `IPv6` 与 `中国大陆常规节点` / `中国大陆优化线路` / `国际与公共节点` 分组，6 列表 `节点 | 网络 / 端口 | 最小 / 均值（ms） | 中位 / P95（ms） | 最大 / 抖动（ms） | 丢包 / 状态` 完整呈现 `measured`（含 `备用` 标记）、`loss`（`100% 丢包`）与 `failed`（失败原因自动掩码 IP）。
   - **`v0.1.7+` `IP 质量检测` 与 `地理位置数据源` 子表（兼容 `v0.1.4`–`v0.1.6`）**：拆分「路由宣告 ASN」与「RIR 网段登记标识（org）」，完整输出 `所在城市`（`city, region` 同名自动去重）、`时区`（`timezone`）、`ASN 类型`（`asn_usage`，多源分歧时追加 `usage_sources` 标注）与 `机构类型`（`company_usage`，`dual_isp: true` 时标注 `（双 ISP）`）；`v0.1.7+` 额外渲染 4 列 **`### 地理位置数据源`**（双栈自动拆为 `### IPv4 地理位置数据源` / `### IPv6 地理位置数据源`：`数据源 | 国家 / 地区 | 城市 / 区域 | 时区`），并列展示 `IPinfo`、`Cloudflare`、`IPWHOIS`、`DB-IP`、`ipapi.is` 五源原始结果。
   - **`v0.1.4+` `服务解锁测试`（5 列表）**：固定渲染 `服务 | 状态 | 区域 | 解锁方式 | 检测备注`，将 `ipv4_unlock` / `ipv6_unlock` 映射为 `原生`（`native`）、`DNS`（`dns`）或 `—`；按报告实际测得的分组动态输出 `国际平台`、`AI 服务`（ChatGPT 区分完整可用与 `仅网页端`，另有 Claude / Google Gemini / Grok / Meta AI）、`搜索与社区`（Google Search / Reddit / Wikipedia，含 `可用（IDC）`、`触发人机验证`、`匿名编辑受限（只读可用）`）及各地区流媒体分组；前端组件自动匹配平台品牌矢量图标、语义状态徽标与解锁区域矢量国旗。
   - **可选新版扩展（按报告能力自动渲染，旧稿零改动兼容）**：`系统信息` 按需附加内核 `TCP 接收缓冲区（rmem）` / `TCP 发送缓冲区（wmem）`；`网络信息` 按需附加 `### NAT 行为探测（RFC 5780 STUN）`（本机与映射端点自动脱敏保留端口）及按起源 ASN 去重的 `### BGP 互联生态与 IXP 交换中心（AS<n>）` + 3 列 IXP 接入表；`IP 质量检测` 邮局表兼容 8 家或 10 家（`+ Mail.ru`、`+ GMX`）并在详情页与 `/port-25-vps/` 逐家展示品牌图标/连通徽标；`iperf3 国际节点` 在存在下行重传数据时自动切换第 5 列为 `重传（上行 / 下行）`。
   - **虚拟机 `%st/%si` 采样**：KVM/Xen/VMware 等虚拟机必须包含 `vm-cpu-telemetry` 代码块（前端渲染为 ECharts 时间轴 DataZoom 折线图）与汇总表；若被测环境为 **LXC / OpenVZ / Docker 容器**（`lowendaff-bench` 不采集 `%st`）或单栈机器客观缺测某章，导入器会自动写入 Frontmatter `omittedSections`（如 `['vm-cpu-telemetry']`），切勿手工删除该声明。
   - `路由追踪` 与 `TCP 大包回程路由` 表头固定 6 列：`跳数 | 应答地址（脱敏） | ASN | 运营商 | 位置 | 最小 RTT（ms）`；不可用或探测失败目标自动以安全行内代码输出诊断并归入对应运营商/服务分组。

---

## 4. 预览核验与串行发布流程

- **视觉核验要点**：
  1. `1440px` 桌面亮/暗模式：所有常规表格（`:not(.editorial-table-wrap--route)`，含 `## 买` 6 列套餐表、`服务解锁测试` 5 列表、7-Zip/UnixBench、Cloudflare/Apple CDN 拆表）均须满足 `scrollWidth - clientWidth <= 1` 零横向溢出。
  2. `390px` 移动端：标题、购买链接、`作者评价` 卡片无挤压截断。
  3. `vm-cpu-telemetry` ECharts 折线图：滚轮/滑块缩放与亮暗主题切换正常；BGP SVG `naturalWidth > 0`。
- **串行门禁验证**（夹具测试会临时写入测试文章，**严禁与构建或格式检查并行**）：
  ```bash
  bun run format:check && \
  bun run urls:check && \
  bun run verify:urls && \
  bun run verify:hooks && \
  bun run verify:map && \
  bun run verify:types && \
  bun run check && \
  PUBLIC_SITE_INDEXABLE=true bun run build && \
  PUBLIC_SITE_INDEXABLE=true bun run verify:release && \
  bun run build && \
  bun run verify:release && \
  bun run verify:readable && \
  bun run verify:bench && \
  bun run verify:seo && \
  bun run verify:indexnow && \
  bun run verify:analytics && \
  bun run verify:fonts && \
  bun run verify:templates && \
  bun run verify:markdown && \
  bun run verify:pipeline
  ```
- **提交与线上核验（仅在用户明确授权提交/发布时执行）**：
  1. `git status` 确认暂存范围不含 `test-results/` 临时文件。
  2. 推送 `origin/main` 后用完整 40 位 SHA（`SHA=$(git rev-parse HEAD)`）检查 `gh run list --commit "$SHA"`，等待 `Content validation` 与 `Deploy static site` 全部 `success`。
  3. 核验 `https://lowendaff.com/deployment.json` 的 `commit` 等于 `$SHA`，且已发布文章返回 `HTTP 200`、草稿或撤下文章返回 `HTTP 404`。
