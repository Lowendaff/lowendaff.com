---
name: lowendaff-dedicated-review
description:
  Import, author, refine, preview, validate, and publish standardized bare-metal
  Dedicated Server benchmark review posts on LowEndAFF (lowendaff_ui) from lowendaff-bench
  (v0.1.5+, backward-compatible with v0.1.2 / v0.1.4) JSON reports. Use ONLY for 独立服务器 / 物理裸机
  / 母鸡 / 单板物理机 reviews (reviewType=dedicated), never for VPS / VMs (use lowendaff-vps-review
  instead). Triggers when the user provides a dedicated server benchmark JSON report,
  bare-metal server offer/specs, IPMI/RAID/SMART details, or dedicated server verdicts
  (独立服务器测试记录、独服测评、物理机验机、SMBIOS 内存插槽、SMART 硬盘健康、NUMA、原生/DNS 解锁、TCP 延迟测试).
tags:
  - lowendaff
  - dedicated-server
  - bare-metal
  - benchmark
  - astro
  - review
---

# LowEndAFF 独立服务器测评导入与发布指南

将 `lowendaff-bench`（`v0.1.5+`，向下兼容 `v0.1.2` / `v0.1.4`）在物理裸机（`system.platform.kind === "dedicated"`，符合 `schemas/bench/lowendaff-bench-dedicated.schema.json` 16 插件定义与 `schemas/bench/lowendaff-bench-report.schema.json`）上生成的 `--format json` 报告与硬件方案/验机评价合成为 `reviewType: 'dedicated'` 标准 `.mdx` 测评文章及脱敏 BGP SVG。

> **类型边界**：本 Skill 仅处理 **独立服务器 / 物理裸机 / 单板物理机**（`reviewType: 'dedicated'`，含 `system.hardware`、`system.storage.raid`、`disk.health`、`memory.numa`，无 `vm_cpu_telemetry`）。若被测机为 KVM/Xen/LXC 等虚拟化实例，必须切换使用 `lowendaff-vps-review`。

## 1. 独立服务器信息采集与验机必核项

收到裸机 JSON 报告与商家配置后，先核对报告中的物理硬件探测结果（`system.hardware`、`system.storage`、`disk.health`、`system.cards`、`memory.numa`），再确认以下社论信息（存疑或缺失时先向用户确认，**切勿猜测坐标或擅自冻结标题**）：

1. **标题与固定链接（极其关键）**：
   - 标准格式：`{Vendor} {地区} {CPU型号/系列} 独立服务器测试记录`，盲盒或特价活动机可写 `{Vendor} {地区} 独立服务器盲盒测试记录`。
   - **输入法错别字检查**：一旦以 `draft: false` 提交，`/reviews/{规范化中文标题}-{测试日期YYYYMMDD}/` 即被 CI 永久冻结且全站禁止 301/别名跳转，生成正式链接前务必复核中文用字。
   - **已发布文章重跑更新规则**：若对已上线的 `draft: false` 独服测评重跑新版 `lowendaff-bench` 更新数据，必须在 `editorial.json` 中显式保留原 `permalink` 与原 `publishedAt`，并填写 `updatedAt: 'YYYY-MM-DD'`。
   - **国旗与产品 Emoji 规则**：标题中不重复写国旗 Emoji（页头由 `country` 自动渲染矢量国旗）；商家机型或方案自带的标识 Emoji 原样保留。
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
4. **独立服务器作者评价（`## 评` 验机核心关注点，切勿套用 VPS 模板）**：
   - **硬件交付核验**：对比商家标称与实测 `机型 / 主板`、CPU 物理颗数/核心数、系统可见内存与硬盘型号是否完全相符（若为盲盒开奖或商家免费升级内存/硬盘，在此点明代表范围）；
   - **SMBIOS 内存插槽、降频与 ECC 纠错**：核查插槽数量与通道对称性、是否存在降频运行（如额定 `3200 MT/s` 实际运行在 `2933 / 2400 MT/s`）、是否存在 **`已插未启用（disabled）` 异常槽位**，以及 **EDAC `CE` / `UE` 纠错计数是否为 0**；
   - **物理盘 SMART 健康度（新盘 vs 二手拆机/矿盘鉴定）**：重点解读每块物理盘（含硬件 RAID 卡穿透槽位）的**通电时长（`hours`）**、**累计写入量（`GB / TB / PB`）与剩余寿命损耗百分比**、**重映射/待定坏块及 SATA CRC 接口传输错误（`interface_errors`）**；
   - **NUMA / 缓存 / 烤机稳定性与多网卡链路**：双路机器点评 `memory.numa` 本地与跨插槽带宽/延迟差距；若 `STREAM` 触发 `below_rule` 点明受大容量 L3 缓存加速；结合 `HPL` 残差、`y-cruncher` 或 `Prime95` 说明满载散热与稳定性；若网卡出现 **`pcie_degraded` 插槽通道受限告警**或双网口 `Bond` 聚合，也在评价中向读者说明。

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
      "Built on a Supermicro SYS-510P-MR (X12STH-SYS board) with an 8-core / 16-thread Xeon E-2388G and dual 32 GB Micron DDR4 ECC RDIMMs reporting zero EDAC uncorrected errors.",
      "The Samsung PM9A1 1 TB NVMe boot drive shows ~1,420 power-on hours, 4.85 TB written, and 1% wear; dedicated ASPEED IPMI 2.0 is included and the 50 TB quota is metered outbound-only."
    ]
  }
}
```

### 运行导入命令

```bash
# 1) 先 dry-run 校验固定链接唯一性、独服硬件表格与缺测声明
npm run review:import -- \
  --report test-results/bench-import/report.json \
  --meta test-results/bench-import/editorial.json \
  --out src/content/posts/<slug>.mdx \
  --dry-run

# 2) 生成草稿（默认 draft: true）与 public/archive-assets/<slug>/bgp-*.svg
npm run review:import -- \
  --report test-results/bench-import/report.json \
  --meta test-results/bench-import/editorial.json \
  --out src/content/posts/<slug>.mdx \
  --overwrite

# 若用户明确要求直接正式发布，追加 --publish（设置 draft: false）
```

> **新插件与 Schema 护栏**：仓库内置 `schemas/bench/lowendaff-bench-{report,vps,dedicated}.schema.json`（`v0.1.5`，独立服务器 16 插件）。若新版 `lowendaff-bench` 新增硬件检测插件或 CPU 烤机子套件，`review:import` 会主动报错拒绝静默丢数据。需先更新 `schemas/bench/`、`src/lib/bench-report-import.ts` 与 `tests/fixtures/bench/dedicated-v0.1.2.json` 并跑通 `npm run verify:bench`。

---

## 3. 独服专属渲染契约与隐私脱敏自检

1. **隐私与硬件序列号零泄露**：
   - `lowendaff-bench` 已在采集端剥离硬盘/内存序列号与 BMC GUID，导入器也会强制脱敏本机公网 IP、邻居/宣告前缀、`ip.quality` 数据源备注、`network.tcping` 失败诊断与 BGP SVG。落盘后仍须检索原始公网 IP 确认 `0` 命中：
     ```bash
     rg -F "<原始被测IPv4或IPv6前缀>" src/content/posts/<slug>.mdx public/archive-assets/<slug>/
     ```
2. **独服专属结构化板块核对**：
   - **无 `vm-cpu-telemetry`**：物理裸机无宿主机 `%st` 争抢，不生成该折线图。
   - **`## 系统信息`**：核对 `机型 / 主板`、`插槽 / 核心 / 逻辑 CPU`、`物理内存 / 系统可见`、`ECC 与内存纠错`（含 EDAC CE/UE）、`固件`、`带外管理（BMC）`；有 SMBIOS Type 17 时自动生成 **`### 内存插槽（SMBIOS）`** 6 列表（含降频对比与 `disabled` 槽位告警，单板 ARM 等设备树机型无插槽表属正常现象）；多路机器自动生成 **`### NUMA 本地与跨节点访问`**。
   - **`## 磁盘性能测试`（强校验 `SMART 与健康状态`）**：
     - `### 磁盘与文件系统` 自动标注 `接口 / 介质`（`NVMe · SSD` / `SCSI · HDD`）、ZFS 共享池 `available_bytes`、`测试目录` 标记及硬件 RAID 卡的 `阵列卷` / `直通盘` 模式；
     - **`### SMART 与健康状态`** 为独服默认必含子节（自动自适应 `GB / TB / PB` 写入量并展示坏块与 SATA CRC `接口错误`）；仅当嵌入式闪存或特殊控制器导致 `disk.health` 客观跳过时，Frontmatter `omittedSections` 会自动声明 `'disk-health'`。
   - **`## 网络信息`**：核对多物理网口的 `链路与速率`（含 `未连接（Down）`）、`聚合与默认路由`（Bond / 网桥 / 默认 IPv4·IPv6 / SR-IOV VF）及 `pcie_degraded` 降速提示。
   - **`v0.1.4+` `## IP 质量检测` 与 `## 服务解锁测试`**：`IP 质量检测` 拆分路由宣告 ASN 与 RIR `org`，并展示 `所在城市`、`时区`、`ASN 类型`（含多源分歧标注）与 `机构类型`（含 `双 ISP` 标记）；`服务解锁测试` 固定渲染 5 列表 `服务 | 状态 | 区域 | 解锁方式 | 检测备注`（`原生` / `DNS` / `—`），前端自动渲染流媒体平台品牌图标、语义状态图标（`✓` / `✕` / `?`）与区域国旗。
   - **`v0.1.5+` `## TCP 延迟测试`（`network.tcping`）与 10 大标准章节**：`v0.1.5+` 默认新增 `TCP 延迟测试`（网络检测 → `TCP 延迟` 页签，6 列展示双栈非特权 TCP 握手最小/均值、中位/P95、最大/抖动与丢包状态；`0.1.4` 及更早旧稿自动豁免）；`0.1.2+` 默认包含 `路由追踪` 与 `TCP 大包回程路由`，路由表头严格锁定为 6 列 `跳数 | 应答地址（脱敏） | ASN | 运营商 | 位置 | 最小 RTT（ms）`，不可用或探测失败目标自动转义为安全行内代码并归入对应运营商/服务标签页。

---

## 4. 预览核验与串行发布流程

- **视觉核验要点**：
  1. `1440px` 桌面亮/暗模式：重点检查独服特有的 **`### 内存插槽（SMBIOS）`（6 列）**、**`### SMART 与健康状态`（7 列）**、**`### 磁盘与文件系统`**、**`### 网卡与公网连通性`** 与 **`## 服务解锁测试`（5 列）** 表格，确保所有常规表格满足 `scrollWidth - clientWidth <= 1` 零横向溢出。
  2. `/map/`、`/` 与 `/tags/` 切换至「独立服务器」筛选视角时，城市标记、列表徽标与文章页头均准确显示「独立服务器」分类且与 VPS 视角严格隔离。
- **串行门禁验证**（夹具测试会临时写入测试文章，**严禁与构建或格式检查并行**）：
  ```bash
  npm run format:check && \
  npm run urls:check && \
  npm run verify:urls && \
  npm run verify:map && \
  npm run verify:types && \
  npm run check && \
  PUBLIC_SITE_INDEXABLE=true npm run build && \
  PUBLIC_SITE_INDEXABLE=true npm run verify:release && \
  npm run build && \
  npm run verify:release && \
  npm run verify:readable && \
  npm run verify:bench && \
  npm run verify:seo && \
  npm run verify:indexnow && \
  npm run verify:analytics && \
  npm run verify:templates && \
  npm run verify:markdown && \
  npm run verify:pipeline
  ```
- **提交与线上核验（仅在用户明确授权提交/发布时执行）**：
  1. `git status` 确认暂存范围不含 `test-results/` 临时文件。
  2. 推送 `origin/main` 后用完整 40 位 SHA（`SHA=$(git rev-parse HEAD)`）检查 `gh run list --commit "$SHA"`，等待 `Content validation` 与 `Deploy static site` 全部 `success`。
  3. 核验 `https://lowendaff.com/deployment.json` 的 `commit` 等于 `$SHA`，且已发布文章返回 `HTTP 200`、草稿或撤下文章返回 `HTTP 404`。
