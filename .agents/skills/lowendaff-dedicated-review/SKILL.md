---
name: lowendaff-dedicated-review
description:
  Import, author, refine, preview, validate, and publish standardized bare-metal
  Dedicated Server benchmark review posts on LowEndAFF (lowendaff_ui) from lowendaff-bench
  (v0.1.7+ / v0.1.8+, backward-compatible with v0.1.2–v0.1.6) JSON reports. Use ONLY for 独立服务器 / 物理裸机
  / 母鸡 / 单板物理机 reviews (reviewType=dedicated), never for VPS / VMs (use lowendaff-vps-review
  instead). Triggers when the user provides a dedicated server benchmark JSON report,
  bare-metal server offer/specs, IPMI/RAID/SMART details, or dedicated server verdicts
  (独立服务器测试记录、独服测评、官网实际套餐/实例型号命名核验、物理机验机、SMBIOS 内存插槽、SMART 硬盘健康、NUMA、原生 IP/广播 IP 权威核验、多源地理位置对照、原生/DNS 解锁、TCP 延迟测试).
tags:
  - lowendaff
  - dedicated-server
  - bare-metal
  - benchmark
  - astro
  - review
---

# LowEndAFF 独立服务器测评导入与发布指南

将 `lowendaff-bench`（`v0.1.7+` / `v0.1.8+`，向下兼容 `v0.1.2`–`v0.1.6`）在物理裸机（`system.platform.kind === "dedicated"`，符合 `schemas/bench/lowendaff-bench-dedicated.schema.json` 16 插件定义与 `schemas/bench/lowendaff-bench-report.schema.json`）上生成的 `--format json` 报告与硬件方案/验机评价合成为 `reviewType: 'dedicated'` 标准 `.mdx` 测评文章及脱敏 BGP SVG。

> **类型边界**：本 Skill 仅处理 **独立服务器 / 物理裸机 / 单板物理机**（`reviewType: 'dedicated'`，含 `system.hardware`、`system.storage.raid`、`disk.health`、`memory.numa`，无 `vm_cpu_telemetry`）。若被测机为 KVM/Xen/LXC 等虚拟化实例，必须切换使用 `lowendaff-vps-review`。

## 1. 独立服务器信息采集与验机必核项

收到裸机 JSON 报告与商家配置后，先核对报告中的物理硬件探测结果（`system.hardware`、`system.storage`、`disk.health`、`system.cards`、`memory.numa`），再确认以下社论信息（存疑或缺失时先向用户确认，**切勿猜测坐标或擅自冻结标题**）：

1. **标题与固定链接（极其关键）**：
   - 标准格式：`{Vendor} {地区} {官网实际套餐名/实例型号或CPU型号} 独立服务器测试记录`，盲盒或特价活动机可写 `{Vendor} {地区} 独立服务器盲盒测试记录`。
   - **官网实际套餐 / 实例型号命名优先规则与聚合页 `seriesLabel` 对齐**：
     - 拟定 `title` 与 `en.title` 前，**必须**先核查商家官网独服订购页的实际商品命名：
       1. **优先采用官网标准化套餐名 / 实例代号**：若商家商城使用明确的实例系列或套餐型号（如 `物语云 中国宁波电信 通用实例B3 独立服务器测试记录` / `WuyuIDC Ningbo, China Telecom B3 Dedicated Server Benchmark Review`、`MEJIRO Network 香港 ARM 独立服务器测试记录`），优先写入官网实际套餐/机型名称；仅当商家直接以裸硬件配置上架、无独立套餐代号时，才退回使用核心 CPU 型号（如 `E-2388G`）或 `独立服务器盲盒`。
       2. **`extractSeriesLabel()` 提取对齐与防地区重复**：商家聚合页（`/vendors/{slug}/`）与 `/dedicated/` 列表通过 `src/lib/vendor-hub-summary.ts` 的 `extractSeriesLabel()` 剥离 `{vendor}`、地区前缀与末尾修饰词后提取长度 **`≤ 26` 字符**的型号徽标。中文标题地区前缀须与 `location` 对齐，英文 `en.title` 地区前缀必须采用与 `en.location` 一致的 **`City, Country` 顺序**（严禁倒写为 `Country City` 导致城市名残留重复）。
   - **输入法错别字检查**：一旦以 `draft: false` 提交，`/reviews/{规范化中文标题}-{测试日期YYYYMMDD}/` 即被 CI 永久冻结且全站禁止 301/别名跳转，生成正式链接前务必复核中文用字。
   - **已发布文章重跑更新与标题修订规则**：若对已上线的 `draft: false` 独服测评重跑新版 `lowendaff-bench` 更新数据，必须在 `editorial.json` 中显式保留原 `permalink` 与原 `publishedAt`，并填写 `updatedAt: 'YYYY-MM-DD'`；若仅修正已上线文章的套餐/实例命名，**只能修改 `title` 与 `en.title`，绝对禁止改动已冻结的 `permalink` 与 `en.permalink`**。
   - **国旗与产品 Emoji 规则**：标题中不重复写国旗 Emoji（页头由 `country` 自动渲染矢量国旗）；商家机型或方案自带的标识 Emoji 原样保留。
   - **商家命名与全量商家聚合页契约（`/vendors/{slug}/` 与 `/en/vendors/{slug}/`）**：全站对所有拥有 `≥ 1` 篇已发布测评的商家自动生成双语商家聚合页（`MIN_VENDOR_HUB_POSTS = 1`，同商家同时拥有 VPS 与独服测评时自动标注类型徽标并汇总横向跑分表）。`vendor` 大小写与简繁体必须与仓库同商家既有文章严格一致（如 `MEJIRO Network`、`物语云`）；纯中文商家名须在 `src/lib/i18n.ts` 的 `VENDOR_EN_NAMES` 注册英文品牌名以生成纯 ASCII 聚合页 slug。
   - **双语 SEO 标题、全站统一 SERP 摘要门禁与购买摘要（`price` / `terms` / `description` / `en.description`）**：
     - `en.title` 自然包含商家名、地区、核心硬件与 `Dedicated Server Benchmark Review`。
     - **中文 `description` 硬门禁**：控制在 **`95–135` 字符（Schema 构建期硬上限 `≤ 140` 字符）**，前置品牌机型、起步价、主板/CPU/ECC/SMART 损耗、RIR 原生/广播 IP 与三网回程结论，**严禁**使用 `实测机器为`、`实测机型为` 或 `下文记录……` 套话。
     - **英文 `en.description` 硬门禁**：控制在 **`120–155` 字符（Schema 构建期硬上限 `≤ 160` 字符）** 防 SERP 截断，直起 `{Vendor} {City} {Model} Dedicated Server ({Price}): ...`，**严禁**使用 `Hands-on benchmark of ...` 或 `Benchmark review of ...` 低密度开头。
     - **全站统一适用与冻结 URL 铁律**：新发独服与全站存量文章统一遵守上述双语摘要门禁与普通家庭带宽回程核验口径；推荐填写清晰的 `price` / `en.price` 与 `terms` / `en.terms`（计费方向、IPMI 权限、退款/换盘条款、付款方式）供商家聚合页提取。润色已发布文章时，**严禁改动已冻结的 `permalink` 与 `en.permalink`**。
2. **地理位置与 3D 地球坐标（必填，禁止自动猜测）**：
   - `country`：两位大写 ISO 代码（如 `HK`、`JP`、`US`、`TW`、`NL`、`DE`）。
   - `location`：机房地区中文名（如 `香港`、`东京`、`法兰克福`）。
   - `geo`：`{ city, latitude, longitude }`，同城文章必须复用仓库既有标准城市名与经纬度，保证 `/map/` 在切换「独立服务器」视角时准确聚合。
3. **独立服务器购买方案（`## 买`）**：
   - **单机纵向详细规格表（`offer`，独服首选）**：
     - 独立服务器涉及物理颗数、ECC、阵列、IP 子网与带外管理，优先使用纵向双列表（`套餐项目 | 商家标称配置与费用`），必填顶层 `purchaseUrl`：
       - `cpu`：标明物理颗数与型号（如 `'2 × Intel Xeon Gold 6138（40C80T）'` 或 `'Intel Xeon E-2388G（8C16T）'`）
       - `memory`：容量、代数与 ECC 类型（如 `'64 GB DDR4 ECC RDIMM'`）
       - `disk`：盘位数量、单盘容量与接口介质（如 `'2 × 1.92 TB 企业级 NVMe SSD'`）
       - `raid`（可选）：交付阵列方式（如 `'默认无阵列，可选软 RAID 0/1'` 或 `'Broadcom MegaRAID 硬件 RAID 10 / HBA 直通'`）
       - `port`：网口速率与独享/保底说明（如 `'1 Gbps 独享'` 或 `'10 Gbps SFP+（保底 1 Gbps）'`）
       - `traffic`：月流量配额及计费方向（如 `'50 TB / 月（出方向计算）'` 或 `'不限流量'`）
       - `ip`：IPv4 数量/子网与 IPv6（如 `'1 个可用 IPv4（/29 可选） + /64 IPv6'`）
       - `ipmi`（可选）：带外管理权限（如 `'独立 IPMI / iDRAC / iLO（支持远程挂载 ISO）'` 或 `'工单免费申请临时 KVM'`）
       - `delivery`（可选）：上架交付时间（如 `'即时自动交付'` 或 `'付款后 2–24 小时内人工上架'`）
       - `monthly` / `setup`：月租与一次性初装费
       - `notes`（可选）：盲盒随机规则、坏盘免费更换承诺、续费同价说明等
   - **多台现机横向表（`plans`）**：当商家商城同时列出多款标准化物理独服实例（如通用多核型、大盘型、高频单核游戏型）时使用；建议合并 `traffic` 与端口/上下行带宽（如 `30TB @ 1Gbps` 或 `不限 @ 500M/50M`，**`@` 两侧保留空格**避免带小数点速率被外部客户端识别为邮件地址）以保持 6 列紧凑表头零横向溢出。若用户要求隐藏月付价格，须在 Frontmatter、`plans`、`description` 与 `## 评` 中彻底省略价格字样。
   - **置顶与奇葩小国字段**：可选设置 `pinned: true`（同商家多篇置顶时前端每次随机抽取 1 篇置顶，其余回落常规日期流）；`/exotic/` 默认严格匹配 `src/lib/exotic.ts` 中的 44 个《奇葩小国》正篇地区代码，可通过可选 `exotic: boolean` 显式覆盖。
   - **推广披露**：含 `aff` 链接时设 `"affiliate": true`，自动追加佣金披露。
4. **独立服务器作者评价（`## 评`、Frontmatter `verdict` 与英文 `en.verdict` / `en.verdictMarkdown`，切勿套用 VPS 模板）**：
   - **硬件交付核验**：对比商家标称与实测 `机型 / 主板`、CPU 物理颗数/核心数、系统可见内存与硬盘型号是否完全相符（若为盲盒开奖或商家免费升级内存/硬盘，在此点明代表范围）；
   - **SMBIOS 内存插槽、降频与 ECC 纠错**：核查插槽数量与通道对称性、是否存在降频运行（如额定 `3200 MT/s` 实际运行在 `2933 / 2400 MT/s`）、是否存在 **`已插未启用（disabled）` 异常槽位**，以及 **EDAC `CE` / `UE` 纠错计数是否为 0**；
   - **物理盘 SMART 健康度（新盘 vs 二手拆机/矿盘鉴定）**：重点解读每块物理盘（含硬件 RAID 卡穿透槽位）的**通电时长（`hours`）**、**累计写入量（`GB / TB / PB`）与剩余寿命损耗百分比**、**重映射/待定坏块及 SATA CRC 接口传输错误（`interface_errors`）**；
   - **NUMA / 缓存 / 烤机稳定性与多网卡链路**：双路机器点评 `memory.numa` 本地与跨插槽带宽/延迟差距；若 `STREAM` 触发 `below_rule` 点明受大容量 L3 缓存加速；结合 `HPL` 残差、`y-cruncher` 或 `Prime95` 说明满载散热与稳定性；若网卡出现 **`pcie_degraded` 插槽通道受限告警**或双网口 `Bond` 聚合，也在评价中向读者说明；
   - **公网 IP 原生或广播真实属性**：结合下方第 5 项 RIPEstat 顶层分配记录核验结果客观说明 IPv4 / IPv6 归属、欺诈分、25 端口连通性与解锁表现。
   - **强制 `shuorenhua-server-review` + `shuorenhua` 双语评价审校步骤（必跑）**：
     - 起草或改写中英文作者评价（`verdict`、`verdictParagraphs` / `## 评`、`en.verdict`、`en.verdictParagraphs` / `en.verdictMarkdown`）时，**必须同时加载并遵循 `shuorenhua-server-review`（说人话评论服务器）与 `shuorenhua`（通用去 AI 味保真审稿）两个 Skill**（本机 `~/.agents/skills/{shuorenhua-server-review,shuorenhua}/SKILL.md` 或 OpenViking `viking://~/skills/{shuorenhua-server-review,shuorenhua}/SKILL.md`）：
       1. **一意一段、严禁长段堆砌（硬红线）**：按「商家与独服定位 / 主板 CPU 与内存 ECC 核验 / 物理盘 SMART 健康与 fio / IP 与解锁 / 公网带宽 / 三网回程 / IPMI、条款与选购建议」拆成 **5–8 个短自然段**；**中文单段控制在 80–220 字（硬上限 ≤ 250 字），英文单段控制在 40–100 词（硬上限 ≤ 120 词）**，严禁把多个维度挤成五六百字密文。
       2. **技术克制与零臆测**：路由表中间跳 `*` 只能写「中间跳未响应（`*`）」，无抓包/官方封装证据时**严禁**写成「隧道 / tunnel / MPLS 隐藏」；引用路由跳点城市时严核真实行政区划（如 `河北廊坊`，严禁拼成 `北京廊坊`）；三网分网说明普通直连（`163 AS4134` / `4837` / `CMI AS58453`）与商业优化（`CN2 GIA AS4809 59.43.*` / 接境内 `59.43.*` 的 `CTGNet AS23764` / `163PP` / `CUII AS9929 218.105.*` / `CMIN2 AS58807`）及中转建议。严格区分**境外子公司仅国际网**（`CTGNet AS23764`、`CUG AS10099`、`CMI AS58453`、`CMIN2 AS58807`）与**境内骨干网**（`AS4134`、`AS4809`、`AS4837`、`AS9929`、`CMNET AS9808`）——如 `AS10099` 入境接 `AS4837` 属普通 `4837` 直连而非 `9929`，`59.43.*` 跳点常隐藏公开 ASN 显示 `*` 须按前缀与核心层切入位置核验；同时严守**去回程控制权不对称**（服务器内测脚本实测的是**回程**，无正向探针证据严禁写“双程精品”）与**单网跨网 IXP 壁垒**（单网优化不可泛写“三网直连均稳”）。中文统一用 **「普通家庭带宽」** 指代 163/169/CMNET 常规宽带探针目标，禁用「居民宽带」，英文用 `standard home broadband targets`；常规机房原籍 IP 统一称 `原生 IP` / `Native IP`，严禁混称为 `Residential IP`。
       3. **平实克制用词、去 AI 八股与生硬译词/怪词**：禁用 `顶层分配账本`（改用 `RIR 顶层分配记录` / `RIR top-level allocation records`）、`GreyNoise 无噪声 / 扫描噪声`（改用 `GreyNoise 未见扫描记录` / `no mass-scanning activity recorded on GreyNoise`）、`路数`、`露头`、`直落`、`妥妥的`、`千万别碰`、`老实配中转`、`残废`、`杀手锏` 等生硬直译词、歧义词或油滑黑话，同时拆掉段首公文总结帽与 `值得注意的是`、`流媒体方面，`、`Notably,`、`standout highlight` 等 AI 路标词。英文版使用地道裸机运维表达（`bare-metal dedicated server`、`out-of-band IPMI`、`exit node`），严禁出现任何汉字或中文全角标点。
       4. **100% 事实与解析器门禁**：完整保留硬件型号、SMBIOS/EDAC/RAID/SMART 实测数值、跑分项、ASN（`AS...`）、脱敏 IP、RIR 与原生/广播判定、欺诈评分、25 端口、解锁结果、价格/条款/IPMI/安全提醒及独立图片/Bilibili 视频行；仅使用普通段落、加粗、斜体、行内代码、显式链接、单段引用与独立图片/视频行（禁用列表与 HTML）。
5. **原生 IP 与广播 IP 权威核验（导入前后必跑，严禁盲信脚本结论）**：
   - **核心判定铁律（三维交叉核验 `Reg` × `DC` × `Geo`）**：
     1. **权威顶层注册国 `Reg`**：只能取自五大 RIR 官方 `delegated-*-extended-latest` 顶层分配记录（通过 RIPEstat `rir-stats-country` 查询父级分配块），**绝不采信**最长前缀子对象（`ASSIGNED` / `SUB-ALLOCATED` / `LEGACY` / IPXO 租用子段）中客户自填的 `country:` 字段（典型反例：美籍 `/16` 拆出 `/23` 经 IPXO 租给香港独服并在 RIPE 子段填 `HK`，顶层分配国实为 `US`）。
     2. **服务器实际物理机房国家 `DC`**：物理裸机真实上架的机房国家代码（即 Frontmatter `country`）。
     3. **多源商业地理库共识 `Geo`**：`v0.1.7+` 由 `ip.quality.geolocation` 独立列出 5 家定位源（`IPinfo`、`Cloudflare`、`IPWHOIS`、`DB-IP`、`ipapi.is`；旧版 `v0.1.4`–`v0.1.6` 为汇总投票字段）。
   - **`v0.1.7+` 采集端架构与导入器派生机制**：
     - `lowendaff-bench v0.1.7+` 移除了采集端主观 `origin` 字段，直接查询 RIPEstat `rir-stats-country` 输出顶层 `rir` + `registered_country`（回退 `whois` 时自动过滤客户子段 `ASSIGNED PA` / `SUB-ALLOCATED PA`）及 5 源 `geolocation[]`；`lowendaff_ui` 导入器自动聚合 5 源国家票数，结合真实物理机房国家 `editorial.country`（`DC`）派生 `原生 / 广播判定`。导入前后仍**必须**执行下方 `verify_ip_origin.py` 独立复核（防止采集时 RIPEstat 网络超时导致 `registered_country` 缺失，或双栈混合属性在正文中误写）。
   - **判定矩阵与三大常见误判陷阱**：
     - **`Reg === DC`**：判定为 **`原生 IP（{DC}）`**（若商业 GeoIP 多数票漂移至其他国家 `X !== DC`，须在 `## 评` 点明「反向定位漂移」及实际流媒体解锁分区）。
     - **`Reg !== DC`**：**一律判定为 `广播 IP（注册地 {Reg}，定位 {DC}）`**。
       - _陷阱 A（子段自填国家伪装）_：IP 经纪商或上游 LIR 划分子网后由终端客户自填机房国 `country:`，普通 WHOIS 工具会误判为原生 IP，RIPEstat `rir-stats-country` 可直接识破。
       - _陷阱 B（GeoIP 更新滞后，`Reg == Geo != DC`）_：跨国宣告后商业 GeoIP 尚未同步，仍投原注册国 `Reg`，部分脚本因 `Reg == Geo` 会误标为 `原生 IP ({Reg})`——实际必须修正为 **`广播 IP（注册地 {Reg}，定位 {DC}）`**。
       - _陷阱 C（双栈 `Unknown` 缺漏）_：当原报告对 IPv6 输出 `origin: "Unknown"` 或缺失 RIR/注册国时，禁止在成稿保留 `未知`，必须查明顶层分配国补齐。
   - **一键权威核验命令（内置零依赖脚本 `scripts/verify_ip_origin.py`）**：
     ```bash
     # 导入前：对着原始 report.json + editorial.json 核验双栈真实属性
     python3 .agents/skills/lowendaff-dedicated-review/scripts/verify_ip_origin.py \
       --report test-results/bench-import/report.json \
       --meta test-results/bench-import/editorial.json

     # 也可直接传入未脱敏 IP / CIDR 与机房国家单点核查
     python3 .agents/skills/lowendaff-dedicated-review/scripts/verify_ip_origin.py \
       --ip <IPv4或CIDR> --ip <IPv6或CIDR> --dc-country <两位大写国家码>
     ```
   - **全篇一致性与英文自动翻译契约**：
     - 若 `report.json` 中的 `registered_country`、`rir` 或 `origin` 与权威核验结果不一致，生成 `.mdx` 后必须同步修正 `## IP 质量检测` 表格中的 `区域互联网注册机构（RIR）`、`注册国家 / GeoIP 投票` 与 `原生 / 广播判定`。
     - `原生 / 广播判定` 单元格必须严格使用全角括号与全角逗号标准句式：**`原生 IP（XX）`** 或 **`广播 IP（注册地 XX，定位 YY）`**（`src/lib/review-i18n.ts` 依赖该精确格式自动翻译为英文页的 `Native IP (XX)` 与 `Broadcast IP (registered XX, GeoIP YY)`，格式偏差会导致 `/en/` 页面残留中文）。
     - 若全部协议栈均为广播 IP，**严禁**在 `tags` / `en.tags` 添加 `原生IP` / `Native IP`，且 `description`、`verdict`、`## 评`、`en.description`、`en.verdict`、`en.verdictMarkdown` 全文表述必须与表格完全一致；若为「IPv4 原生 + IPv6 广播」混合双栈，正文中须分别指明各栈属性，严禁笼统写成「双栈原生 IP」。

---

## 2. 编写独服元数据并执行导入

将原始报告与社论 JSON 放在被 Git 忽略的 `test-results/bench-import/` 下（**严禁将临时 JSON 提交进仓库**）。

### 独服 `editorial.json` 标准模板

```json
{
  "reviewType": "dedicated",
  "draft": true,
  "title": "ExampleHost 东京 E-2388G 独立服务器测试记录",
  "publishedAt": "2026-11-25",
  "testedAt": "2026-11-25 20:00 CST",
  "vendor": "ExampleHost",
  "country": "JP",
  "location": "东京",
  "geo": {
    "city": "东京",
    "latitude": 35.6895,
    "longitude": 139.6917
  },
  "tags": ["Xeon", "独立服务器", "ECC"],
  "affiliate": true,
  "purchaseUrl": "https://example.com/dedicated/order?aff=1",
  "price": "$129.00 / 月",
  "offer": {
    "cpu": "Intel Xeon E-2388G（1 颗 8 核 16 线程）",
    "memory": "64 GB DDR4 ECC RDIMM（2 × 32 GB）",
    "disk": "1 × 1 TB NVMe SSD + 1 × 2 TB 企业级 HDD",
    "raid": "板载 NVMe 直通 + MegaRAID 硬件阵列卡",
    "port": "1 Gbps 独享（可选升级 10 Gbps）",
    "traffic": "50 TB / 月（出方向计算）",
    "ip": "1 个 IPv4 + /64 IPv6",
    "ipmi": "独立 ASPEED IPMI 2.0（含远程 KVM 与虚拟介质）",
    "delivery": "付款后 2 小时内自动交付",
    "monthly": "$129.00",
    "setup": "免初装费",
    "notes": "支持工单免费更换存在 SMART 坏块的物理硬盘。"
  },
  "verdict": "超微原厂准系统搭配 Xeon E-2388G 与 ECC 内存，无虚拟化损耗；NVMe 系统盘损耗仅 1%，提供独立 IPMI 带外管理（流量以出方向计算）。",
  "verdictParagraphs": [
    "实测机型为 Supermicro SYS-510P-MR（主板 X12STH-SYS），搭载单颗 8 核 16 线程 Xeon E-2388G 与两条 32 GB 美光 DDR4 ECC RDIMM，EDAC 内存未纠正错误为 0。",
    "主系统盘为三星 PM9A1 1 TB NVMe（通电约 1420 小时、累计写入 4.85 TB、寿命仅消耗 1%），健康状况良好；副盘挂载在 MegaRAID 3108 阵列卡下。",
    "配备独立 ASPEED IPMI 2.0 带外管理，重装系统与救砖方便；月流量 50 TB 按出方向单向计算。"
  ],
  "en": {
    "title": "ExampleProvider Tokyo Xeon E-2388G Dedicated Server Benchmark Review",
    "location": "Tokyo, Japan",
    "city": "Tokyo",
    "tags": ["Xeon", "Dedicated Server", "ECC"],
    "price": "$129.00/mo",
    "offer": {
      "cpu": "Intel Xeon E-2388G (1x 8C/16T)",
      "memory": "64 GB DDR4 ECC RDIMM (2x 32 GB)",
      "disk": "1x 1 TB NVMe SSD + 1x 2 TB Enterprise HDD",
      "raid": "Onboard NVMe + MegaRAID Hardware Controller",
      "port": "1 Gbps Dedicated (10 Gbps Upgrade Optional)",
      "traffic": "50 TB/mo (Outbound Only)",
      "ip": "1x IPv4 + /64 IPv6",
      "ipmi": "Dedicated ASPEED IPMI 2.0 with KVM-over-IP & Virtual Media",
      "delivery": "Automated provisioning within 2 hours",
      "monthly": "$129.00",
      "setup": "No setup fee",
      "notes": "Free replacement via ticket for any drive reporting SMART bad sectors."
    },
    "verdict": "Supermicro bare-metal chassis with Xeon E-2388G and 64 GB ECC RAM; 1% wear on the PM9A1 NVMe boot drive and dedicated ASPEED IPMI 2.0 (50 TB outbound-only).",
    "verdictParagraphs": [
      "Supermicro SYS-510P-MR (X12STH-SYS board) with an 8-core / 16-thread Xeon E-2388G and dual 32 GB Micron DDR4 ECC RDIMMs, reporting zero EDAC uncorrected errors.",
      "The Samsung PM9A1 1 TB NVMe boot drive shows ~1,420 power-on hours, 4.85 TB written, and 1% wear; dedicated ASPEED IPMI 2.0 is included and the 50 TB quota is metered outbound-only."
    ]
  }
}
```

### 运行 `shuorenhua-server-review` + `shuorenhua` 评价审校并执行导入

在运行 `review:import` 前，先对照 `shuorenhua-server-review` 的真机验机视角与 `shuorenhua` 的「交付前核对」逐句复查 `editorial.json` 中的 `verdict`、`verdictParagraphs`、`en.verdict` 与 `en.verdictParagraphs`（若后续直接在 `.mdx` 中补充或修订 `## 评` 与 `en.verdictMarkdown`，落盘后同样须跑一遍双技能核对）：

```bash
# 1) 先 dry-run 校验固定链接唯一性、独服硬件表格与缺测声明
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

> **新插件与 Schema 护栏**：仓库内置 `schemas/bench/lowendaff-bench-{report,vps,dedicated}.schema.json`（`v0.1.7`，独立服务器 16 插件，向下兼容 `v0.1.2`–`v0.1.6`）。若新版 `lowendaff-bench` 新增硬件检测插件、新结构体字段或 CPU 烤机子套件，`review:import` 会主动报错拒绝静默丢数据。需先更新 `schemas/bench/`、`src/lib/bench-report-import.ts` 与测试夹具并跑通 `bun run verify:bench`。

---

## 3. 独服专属渲染契约与隐私脱敏自检

1. **隐私与硬件序列号零泄露**：
   - `lowendaff-bench` 已在采集端剥离硬盘/内存序列号与 BMC GUID，导入器也会强制脱敏本机公网 IP、邻居/宣告前缀、`ip.quality` 数据源备注、`network.tcping` 失败诊断与 BGP SVG。落盘后仍须同时执行原始公网 IP `0` 命中检查与 RIPEstat 原生/广播一致性门禁检查：
     ```bash
     rg -F "<原始被测IPv4或IPv6前缀>" src/content/posts/<slug>.mdx public/archive-assets/<slug>/
     python3 .agents/skills/lowendaff-dedicated-review/scripts/verify_ip_origin.py --mdx src/content/posts/<slug>.mdx --check
     ```
2. **独服专属结构化板块核对**：
   - **无 `vm-cpu-telemetry`**：物理裸机无宿主机 `%st` 争抢，不生成该折线图。
   - **`## 系统信息`**：核对 `机型 / 主板`、`插槽 / 核心 / 逻辑 CPU`、`物理内存 / 系统可见`、`ECC 与内存纠错`（含 EDAC CE/UE）、`固件`、`带外管理（BMC）`；有 SMBIOS Type 17 时自动生成 **`### 内存插槽（SMBIOS）`** 6 列表（含降频对比与 `disabled` 槽位告警，单板 ARM 等设备树机型无插槽表属正常现象）；多路机器自动生成 **`### NUMA 本地与跨节点访问`**。
   - **`## 磁盘性能测试`（强校验 `SMART 与健康状态`）**：
     - `### 磁盘与文件系统` 自动标注 `接口 / 介质`（`NVMe · SSD` / `SCSI · HDD`）、ZFS 共享池 `available_bytes`、`测试目录` 标记及硬件 RAID 卡的 `阵列卷` / `直通盘` 模式；
     - **`### SMART 与健康状态`** 为独服默认必含子节（自动自适应 `GB / TB / PB` 写入量并展示坏块与 SATA CRC `接口错误`）；仅当嵌入式闪存或特殊控制器导致 `disk.health` 客观跳过时，Frontmatter `omittedSections` 会自动声明 `'disk-health'`。
   - **`## 网络信息`**：核对多物理网口的 `链路与速率`（含 `未连接（Down）`）、`聚合与默认路由`（Bond / 网桥 / 默认 IPv4·IPv6 / SR-IOV VF）及 `pcie_degraded` 降速提示。
   - **`v0.1.7+` `## IP 质量检测`、`### 地理位置数据源` 与 `## 服务解锁测试`（兼容 `v0.1.4`–`v0.1.6`）**：`IP 质量检测` 拆分路由宣告 ASN 与 RIR `org`，展示 `所在城市`、`时区`、`ASN 类型`（含多源分歧标注）与 `机构类型`（含 `双 ISP` 标记），且 `v0.1.7+` 额外渲染 4 列 **`### 地理位置数据源`**（双栈自动拆为 `### IPv4 地理位置数据源` / `### IPv6 地理位置数据源`：`数据源 | 国家 / 地区 | 城市 / 区域 | 时区`），并列展示 `IPinfo`、`Cloudflare`、`IPWHOIS`、`DB-IP`、`ipapi.is` 五源原始结果；`服务解锁测试` 固定渲染 5 列表 `服务 | 状态 | 区域 | 解锁方式 | 检测备注`（`原生` / `DNS` / `—`），前端自动渲染流媒体平台品牌图标、语义状态图标（`✓` / `✕` / `?`）与区域国旗。
   - **`v0.1.5+` `## TCP 延迟测试`（`network.tcping`）与 10 大标准章节**：`v0.1.5+` 默认新增 `TCP 延迟测试`（网络检测 → `TCP 延迟` 页签，6 列展示双栈非特权 TCP 握手最小/均值、中位/P95、最大/抖动与丢包状态；`0.1.4` 及更早旧稿自动豁免）；`0.1.2+` 默认包含 `路由追踪` 与 `TCP 大包回程路由`，路由表头严格锁定为 6 列 `跳数 | 应答地址（脱敏） | ASN | 运营商 | 位置 | 最小 RTT（ms）`，不可用或探测失败目标自动转义为安全行内代码并归入对应运营商/服务标签页。

---

## 4. 预览核验与串行发布流程

- **视觉核验要点**：
  1. `1440px` 桌面亮/暗模式：重点检查独服特有的 **`### 内存插槽（SMBIOS）`（6 列）**、**`### SMART 与健康状态`（7 列）**、**`### 磁盘与文件系统`**、**`### 网卡与公网连通性`** 与 **`## 服务解锁测试`（5 列）** 表格，确保所有常规表格满足 `scrollWidth - clientWidth <= 1` 零横向溢出。
  2. `/map/`、`/` 与 `/tags/` 切换至「独立服务器」筛选视角时，城市标记、列表徽标与文章页头均准确显示「独立服务器」分类且与 VPS 视角严格隔离。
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
