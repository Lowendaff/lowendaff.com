import { parseReadableReview } from './readable-review.ts';
import type { Review, ReviewBlock, ReviewSection } from './review-model.ts';

export const EN_SECTION_TITLES: Record<string, string> = {
  买: 'Plans & Pricing',
  评: 'Verdict',
  系统信息: 'System Info',
  'CPU 性能测试': 'CPU Benchmark',
  磁盘性能测试: 'Disk Benchmark',
  网络信息: 'Network Info',
  'BGP 透视': 'BGP Visibility',
  'IP 质量检测': 'IP Reputation',
  服务解锁测试: 'Streaming & AI Unlock',
  网络带宽测试: 'Regional Bandwidth',
  'Cloudflare Speedtest': 'Cloudflare Speedtest',
  'Apple CDN Speedtest': 'Apple CDN Speedtest',
  'TCP 延迟测试': 'TCP Latency',
  路由追踪: 'ICMP Return Routes',
  'TCP 大包回程路由': 'TCP Large-Packet Return Routes',
  去程路由追踪: 'Outbound Routes',
  'IPv4 质量分析': 'IPv4 Quality Analysis',
  'Bench Report': 'Bench Report',
};

const EXACT_HEADINGS_EN: Record<string, string> = {
  // System Info
  实测平台: 'Test Platform',
  '虚拟化 CPU 抢占与软中断采样': 'VM CPU Steal (%st) & SoftIRQ (%si) Telemetry',
  'sysbench 内存读写': 'sysbench Memory Read / Write',
  'STREAM 内存带宽': 'STREAM Memory Bandwidth',
  缓存与主存延迟: 'Cache & Memory Latency',
  '内存插槽（SMBIOS）': 'Memory Slots (SMBIOS)',
  'NUMA 本地与跨节点访问': 'NUMA Local & Cross-Node Access',
  // Disk
  虚拟磁盘与文件系统: 'Virtual Disks & Filesystems',
  磁盘与文件系统: 'Disks & Filesystems',
  'SMART 与健康状态': 'SMART & Drive Health',
  // Network & BGP
  虚拟网卡与公网连通性: 'Virtual NICs & Public Connectivity',
  网卡与公网连通性: 'NICs & Public Connectivity',
  'NAT 行为探测（RFC 5780 STUN）': 'NAT Behavior Discovery (RFC 5780 STUN)',
  'IPv4 BGP 路径观测': 'IPv4 BGP Path Visibility',
  'IPv6 BGP 路径观测': 'IPv6 BGP Path Visibility',
  'BGP 互联生态与 IXP 交换中心': 'BGP Interconnection & IXP Presence',
  // IP Reputation
  'IPv4 基础属性与归属': 'IPv4 Attributes & Registration',
  'IPv6 基础属性与归属': 'IPv6 Attributes & Registration',
  地理位置数据源: 'Geolocation Providers',
  'IPv4 地理位置数据源': 'IPv4 Geolocation Providers',
  'IPv6 地理位置数据源': 'IPv6 Geolocation Providers',
  风险评分与安全情报: 'Risk Scores & Threat Intelligence',
  'IPv4 风险评分与安全情报': 'IPv4 Risk Scores & Threat Intelligence',
  'IPv6 风险评分与安全情报': 'IPv6 Risk Scores & Threat Intelligence',
  '风险特征与 DNSBL 黑名单': 'Risk Signals & DNSBL Blacklists',
  'IPv4 风险特征与 DNSBL 黑名单': 'IPv4 Risk Signals & DNSBL Blacklists',
  'IPv6 风险特征与 DNSBL 黑名单': 'IPv6 Risk Signals & DNSBL Blacklists',
  '邮局 25 端口连通性': 'Outbound SMTP Port 25 Connectivity',
  'IPv4 邮局 25 端口连通性': 'IPv4 Outbound SMTP Port 25 Connectivity',
  'IPv6 邮局 25 端口连通性': 'IPv6 Outbound SMTP Port 25 Connectivity',
  // Unlock
  亚洲平台: 'Asia-Pacific',
  欧洲平台: 'Europe',
  美洲平台: 'Americas',
  大洋洲平台: 'Oceania',
  北美平台: 'North America',
  东南亚平台: 'Southeast Asia',
  国际平台: 'Global',
  'AI 服务': 'AI Services',
  搜索与社区: 'Search & Community',
  其他: 'Other',
  // Regional Bandwidth
  'iperf3 国际节点': 'iperf3 International Endpoints',
  泰尔国内运营商测速: 'Mainland China Carrier Speedtest (CAICT Taier)',
  // Cloudflare Speedtest
  上下行吞吐与传输流量: 'Throughput & Transferred Data',
  'IPv4 上下行吞吐与传输流量': 'IPv4 Throughput & Transferred Data',
  'IPv6 上下行吞吐与传输流量': 'IPv6 Throughput & Transferred Data',
  空载与负载延迟统计: 'Idle & Loaded Latency',
  'IPv4 空载与负载延迟统计': 'IPv4 Idle & Loaded Latency',
  'IPv6 空载与负载延迟统计': 'IPv6 Idle & Loaded Latency',
  '延迟分位分布（ms）': 'Latency Percentiles (ms)',
  'IPv4 延迟分位分布（ms）': 'IPv4 Latency Percentiles (ms)',
  'IPv6 延迟分位分布（ms）': 'IPv6 Latency Percentiles (ms)',
  'UDP 与稳定性': 'UDP & Connection Quality',
  'IPv4 UDP 与稳定性': 'IPv4 UDP & Connection Quality',
  'IPv6 UDP 与稳定性': 'IPv6 UDP & Connection Quality',
  // Apple CDN Speedtest
  节点与空载延迟基准: 'Endpoint & Idle Latency Baseline',
  分轮吞吐与传输流量: 'Per-Round Throughput & Data',
  分轮负载延迟分布: 'Per-Round Loaded Latency',
  // TCP Latency
  'IPv4 · 中国大陆常规节点': 'IPv4 · Mainland China Standard Nodes',
  'IPv4 · 中国大陆优化线路': 'IPv4 · Mainland China Premium Routes',
  'IPv4 · 国际与公共节点': 'IPv4 · Global & Public Endpoints',
  'IPv4 · 全球核心枢纽': 'IPv4 · Global Core Hubs',
  'IPv6 · 中国大陆常规节点': 'IPv6 · Mainland China Standard Nodes',
  'IPv6 · 中国大陆优化线路': 'IPv6 · Mainland China Premium Routes',
  'IPv6 · 国际与公共节点': 'IPv6 · Global & Public Endpoints',
  'IPv6 · 全球核心枢纽': 'IPv6 · Global Core Hubs',
  // Leased Line
  专线接入与限制说明: 'Leased-Line Ingress & Restrictions',
  // Route Tracing
  中国境内目标: 'Mainland China Targets',
  主要公共服务: 'Public Services',
  主要国际网络运营商: 'International Carriers',
};

const EXACT_HEADERS_EN: Record<string, string> = {
  // Generic & System
  专线项目: 'Leased-Line Spec',
  规格与限制说明: 'Details & Restrictions',
  项目: 'Item',
  结果: 'Value',
  属性: 'Attribute',
  指标: 'Metric',
  均值: 'Avg',
  峰值: 'Peak',
  峰值出现阶段: 'Peak Stage',
  线程数: 'Threads',
  线程: 'Threads',
  每线程块大小: 'Block / Thread',
  '读取（MiB/s）': 'Read (MiB/s)',
  '写入（MiB/s）': 'Write (MiB/s)',
  'Copy（MB/s）': 'Copy (MB/s)',
  'Scale（MB/s）': 'Scale (MB/s)',
  'Add（MB/s）': 'Add (MB/s)',
  'Triad（MB/s）': 'Triad (MB/s)',
  层级: 'Level',
  '工作集（KiB）': 'Working Set (KiB)',
  '访问延迟（ns）': 'Latency (ns)',
  插槽: 'Slot',
  '容量 / 状态': 'Capacity / State',
  规格: 'Spec',
  '频率（运行 / 额定）': 'Speed (Configured / Rated)',
  厂商: 'Manufacturer',
  料号: 'Part Number',
  'CPU 节点': 'CPU Node',
  内存节点: 'Memory Node',
  '带宽（MiB/s）': 'Bandwidth (MiB/s)',
  '延迟（ns）': 'Latency (ns)',
  // CPU
  单核: 'Single-Core',
  多核: 'Multi-Core',
  每秒事件数: 'Events / sec',
  并发副本数: 'Copies',
  综合指数: 'Index Score',
  子项: 'Subtest',
  原生单位: 'Unit',
  单副本速率: '1-Copy Rate',
  多副本速率: 'Multi-Copy Rate',
  单副本指数: '1-Copy Index',
  '单 / 多副本指数': '1-Copy / Multi-Copy Index',
  'CPU 利用率': 'CPU Usage',
  '压缩 / 解压（KiB/s）': 'Comp / Decomp (KiB/s)',
  '压缩 / 解压（MIPS）': 'Comp / Decomp (MIPS)',
  '单核效率（MIPS）': 'Per-Core (MIPS)',
  '总评（MIPS）': 'Total (MIPS)',
  工具读数: 'Score',
  '矩阵阶数 N': 'Matrix N',
  '分块 NB': 'Block NB',
  '用时（s）': 'Time (s)',
  残差: 'Residual',
  调优模式: 'Tuning',
  计算位数: 'Digits',
  '计算用时（s）': 'Compute (s)',
  '总用时（s）': 'Wall (s)',
  'CPU 利用率（%）': 'CPU Usage (%)',
  '多核效率（%）': 'Multi-Core Eff. (%)',
  '工作线程 / FFT': 'Workers / FFT',
  '实测时长（s）': 'Duration (s)',
  完成测试数: 'Tests Passed',
  '错误 / 警告': 'Errors / Warnings',
  本轮结果: 'Result',
  // Disk
  设备: 'Device',
  型号: 'Model',
  接口: 'Interface',
  '接口 / 介质': 'Interface / Media',
  '容量（GB）': 'Size (GB)',
  文件系统与可用空间: 'Filesystem & Free Space',
  '通电（h）': 'Power-On (h)',
  '温度（°C）': 'Temp (°C)',
  累计写入: 'Total Written',
  寿命已消耗: 'Wear Used',
  '坏块 / 接口错误': 'Bad Blocks / Bus Errors',
  块大小: 'Block Size',
  '读取（KiB/s）': 'Read (KiB/s)',
  '读取 IOPS': 'Read IOPS',
  '写入（KiB/s）': 'Write (KiB/s)',
  '写入 IOPS': 'Write IOPS',
  // Network & BGP
  '虚拟网卡型号 / 驱动': 'vNIC Model / Driver',
  '网卡型号 / 驱动': 'NIC Model / Driver',
  链路与速率: 'Link & Speed',
  聚合与默认路由: 'Bonding & Default Route',
  宣告前缀: 'Prefix',
  '起源 ASN': 'Origin ASN',
  不同路径数: 'Distinct Paths',
  观测对等体数: 'Observed Peers',
  观测到的直接上游: 'Direct Upstreams',
  '交换中心（IXP）': 'Internet Exchange (IXP)',
  接入总带宽: 'Port Capacity',
  接入协议栈: 'Peering Stacks',
  // IP Reputation
  检测结果: 'Result',
  数据源: 'Source',
  '国家 / 地区': 'Country / Region',
  '城市 / 区域': 'City / Subdivision',
  时区: 'Timezone',
  评估结果: 'Assessment',
  风险维度: 'Signal',
  核验源数: 'Sources Checked',
  标记情况: 'Status',
  邮件服务商: 'Mail Provider',
  连通状态: 'Connectivity',
  // Streaming Unlock
  服务: 'Service',
  状态: 'Status',
  区域: 'Region',
  解锁方式: 'Mode',
  检测备注: 'Notes',
  // Speedtest & Bandwidth
  'IPv4 节点': 'IPv4 Endpoint',
  'IPv6 节点': 'IPv6 Endpoint',
  服务商: 'Provider',
  '上传（Mbps）': 'Upload (Mbps)',
  '下载（Mbps）': 'Download (Mbps)',
  上传重传: 'Retransmits',
  '重传（上行 / 下行）': 'Retransmits (Up / Down)',
  '上传 RTT（ms）': 'Upload RTT (ms)',
  城市: 'City',
  运营商: 'Network',
  方向: 'Direction',
  '总吞吐（Mbps）': 'Throughput (Mbps)',
  '中位数（Mbps）': 'Median (Mbps)',
  'P25 / P75（Mbps）': 'P25 / P75 (Mbps)',
  'P95 / P99（Mbps）': 'P95 / P99 (Mbps)',
  '传输流量 / 用时': 'Data / Duration',
  '收 / 发': 'Recv / Sent',
  '最小（ms）': 'Min (ms)',
  '均值（ms）': 'Avg (ms)',
  '中位数（ms）': 'Med (ms)',
  '最大（ms）': 'Max (ms)',
  '抖动 / 丢包': 'Jitter / Loss',
  'P50（中位）': 'P50 (Median)',
  '已收 / 已发': 'Recv / Sent',
  '延迟中位数（ms）': 'Median RTT (ms)',
  '抖动（ms）': 'Jitter (ms)',
  '丢包 / 乱序（%）': 'Loss / Out-of-Order (%)',
  'MOS / 质量': 'MOS / Quality',
  空载采样数: 'Idle Samples',
  '吞吐（Mbps）': 'Throughput (Mbps)',
  传输流量: 'Transferred',
  故障: 'Faults',
  '方向 / 线程': 'Direction / Threads',
  样本数: 'Samples',
  // TCP Latency & Routes
  节点: 'Endpoint',
  '网络 / 端口': 'ASN / Port',
  '最小 / 均值（ms）': 'Min / Avg (ms)',
  '中位 / P95（ms）': 'Median / P95 (ms)',
  '最大 / 抖动（ms）': 'Max / Jitter (ms)',
  '丢包 / 状态': 'Loss / Status',
  跳数: 'Hop',
  '应答地址（脱敏）': 'Responder (Masked)',
  位置: 'Location',
  '最小 RTT（ms）': 'Min RTT (ms)',
  // Fallback Buy headers (for synthetic test fixtures without en.buyMarkdown)
  套餐: 'Plan',
  内存: 'RAM',
  硬盘: 'Storage',
  流量: 'Traffic',
  端口: 'Port',
  特性与线路: 'Features & Route',
  价格: 'Price',
  购买: 'Order',
  套餐项目: 'Item',
  商家标称配置与费用: 'Advertised Spec & Pricing',
};

const CN_CITIES: Array<[string, string]> = [
  ['呼和浩特', 'Hohhot'],
  ['乌鲁木齐', 'Urumqi'],
  ['石家庄', 'Shijiazhuang'],
  ['哈尔滨', 'Harbin'],
  ['北京', 'Beijing'],
  ['上海', 'Shanghai'],
  ['广州', 'Guangzhou'],
  ['深圳', 'Shenzhen'],
  ['成都', 'Chengdu'],
  ['杭州', 'Hangzhou'],
  ['南京', 'Nanjing'],
  ['武汉', 'Wuhan'],
  ['西安', "Xi'an"],
  ['天津', 'Tianjin'],
  ['重庆', 'Chongqing'],
  ['太原', 'Taiyuan'],
  ['沈阳', 'Shenyang'],
  ['长春', 'Changchun'],
  ['合肥', 'Hefei'],
  ['福州', 'Fuzhou'],
  ['南昌', 'Nanchang'],
  ['济南', 'Jinan'],
  ['郑州', 'Zhengzhou'],
  ['长沙', 'Changsha'],
  ['南宁', 'Nanning'],
  ['海口', 'Haikou'],
  ['贵阳', 'Guiyang'],
  ['昆明', 'Kunming'],
  ['拉萨', 'Lhasa'],
  ['兰州', 'Lanzhou'],
  ['西宁', 'Xining'],
  ['银川', 'Yinchuan'],
];

const CN_CARRIERS: Array<[string, string]> = [
  ['教育网', 'CERNET'],
  ['广电', 'CBN'],
  ['电信', 'Telecom'],
  ['联通', 'Unicom'],
  ['移动', 'Mobile'],
];

function translateCityCarrierName(input: string): string {
  let out = input;
  for (const [cn, en] of CN_CITIES) {
    out = out.replaceAll(cn, `${en} `);
  }
  for (const [cn, en] of CN_CARRIERS) {
    out = out.replaceAll(cn, ` ${en} `);
  }
  return out
    .replace(/\s+/g, ' ')
    .replace(/\s+\)/g, ')')
    .replace(/\(\s+/g, '(')
    .trim();
}

export function translateBenchmarkHeading(text: string): string {
  const trimmed = text.trim();
  if (EXACT_HEADINGS_EN[trimmed]) return EXACT_HEADINGS_EN[trimmed];
  const bgpEcoMatch = trimmed.match(/^BGP 互联生态与 IXP 交换中心（(AS\d+)）$/);
  if (bgpEcoMatch) {
    return `BGP Interconnection & IXP Presence (${bgpEcoMatch[1]})`;
  }
  if (!/[\p{Script=Han}]/u.test(trimmed)) return trimmed;
  if (trimmed.endsWith('（目标）')) {
    return `${translateCityCarrierName(trimmed.slice(0, -4))} (Target)`;
  }
  return translateCityCarrierName(trimmed);
}

export function translateTableHeader(header: string): string {
  const trimmed = header.trim();
  return EXACT_HEADERS_EN[trimmed] ?? trimmed;
}

const EXACT_CELLS_EN: Record<string, string> = {
  // System Info keys
  虚拟化环境: 'Virtualization',
  '架构 / 处理器（系统可见）': 'Arch / CPU (Guest Visible)',
  '架构 / 处理器': 'Arch / Processor',
  '机型 / 主板': 'Chassis / Board',
  '插槽 / 核心 / 逻辑 CPU': 'Sockets / Cores / Threads',
  '分配的 vCPU / 进程可用': 'Allocated vCPU / Usable',
  报告频率: 'Reported Clock',
  'CPU 缓存': 'CPU Cache',
  '物理内存 / 系统可见': 'Physical / Usable RAM',
  '系统可见内存 / 采样时已用': 'Total / Used RAM at Sample',
  'ECC 与内存纠错': 'ECC & Error Reporting',
  '系统采样时的 swap': 'Swap at Sample',
  固件: 'Firmware',
  '带外管理（BMC）': 'Out-of-Band (BMC)',
  '虚拟磁盘 / 根文件系统': 'Virtual Disk / Root FS',
  '系统 / 内核 / C 库': 'OS / Kernel / libc',
  系统运行时间: 'System Uptime',
  '采样时系统负载（1 / 5 / 15 min）': 'Load Average (1 / 5 / 15 min)',
  '拥塞控制 / 队列': 'Congestion Control / qdisc',
  'TCP 接收缓冲区（min / default / max）':
    'TCP Receive Buffer (min / default / max)',
  'TCP 发送缓冲区（min / default / max）':
    'TCP Send Buffer (min / default / max)',
  '宿主机 CPU 抢占（%st）': 'CPU Steal (%st)',
  '软中断开销（%si）': 'SoftIRQ (%si)',
  主存: 'Main Memory',
  空槽: 'Empty',
  已插未启用: 'Disabled',
  未知容量: 'Unknown Size',
  'ACPI IPMI 设备（IPI0001）': 'ACPI IPMI Device (IPI0001)',
  'IPMI 驱动已就绪': 'IPMI Driver Ready',
  '固件声明支持 BMC': 'Firmware Reports BMC Support',
  // CPU subtests & statuses
  整数: 'Integer Math',
  浮点: 'Floating Point Math',
  质数: 'Prime Numbers',
  排序: 'Sorting',
  加密: 'Encryption',
  压缩: 'Compression',
  物理模拟: 'Physics',
  扩展指令: 'Extended Instructions',
  通过: 'Passed',
  未通过: 'Failed',
  // Disk & SMART
  '通过（Passed）': 'Passed',
  '失败（Failed）': 'Failed',
  '不支持 SMART': 'SMART Unsupported',
  '未知（SMART 已关闭）': 'Unknown (SMART Disabled)',
  测试失败: 'Failed',
  // Network & IP Reputation
  'NAT 拓扑类型': 'NAT Topology',
  '映射行为（Mapping）': 'Mapping Behavior',
  '过滤行为（Filtering）': 'Filtering Behavior',
  源端口保持: 'Source Port Preservation',
  'NAT 回流（Hairpin）': 'NAT Hairpinning',
  '本机 / 映射端点（脱敏）': 'Local / Mapped Endpoint (Masked)',
  '测试节点与握手 RTT': 'STUN Server & Handshake RTT',
  '公网直连（Open Internet）': 'Open Internet (Direct Public IP)',
  '公网直连（状态防火墙 Symmetric UDP Firewall）':
    'Direct Public IP (Symmetric UDP Firewall)',
  '全锥形 NAT（Full Cone / NAT 1）': 'Full Cone NAT (NAT 1)',
  '受限锥形 NAT（Restricted Cone / NAT 2）':
    'Address-Restricted Cone NAT (NAT 2)',
  '端口受限锥形 NAT（Port-Restricted Cone / NAT 3）':
    'Port-Restricted Cone NAT (NAT 3)',
  '对称型 NAT（Symmetric / NAT 4）': 'Symmetric NAT (NAT 4)',
  'UDP 被阻断（UDP Blocked）': 'UDP Blocked',
  '无地址转换（Direct）': 'Direct (No NAT)',
  '直连无转换（Direct）': 'Direct (No NAT)',
  '端点无关映射（Endpoint-Independent）': 'Endpoint-Independent',
  '目标地址相关映射（Address-Dependent）': 'Address-Dependent',
  '目标地址与端口相关映射（Address-and-Port-Dependent）':
    'Address-and-Port-Dependent',
  '端点无关过滤（Endpoint-Independent）': 'Endpoint-Independent',
  '源地址相关过滤（Address-Dependent）': 'Address-Dependent',
  '源地址与端口相关过滤（Address-and-Port-Dependent）':
    'Address-and-Port-Dependent',
  '保持源端口（Preserved）': 'Preserved',
  '重写源端口（Changed）': 'Changed',
  '不适用（公网直连）': 'Not Applicable (Direct Public IP)',
  '支持（Supported）': 'Supported',
  '不支持（Unsupported）': 'Unsupported',
  'BGP 互联邻居规模': 'BGP Neighbor Footprint',
  '直连 Tier-1 骨干': 'Direct Tier-1 Backbones',
  '中转可达 Tier-1 骨干': 'Transit Tier-1 Backbones',
  'PeeringDB 档案': 'PeeringDB Profile',
  '无直连 Tier-1': 'None direct',
  未观测到: 'None observed',
  '未在 PeeringDB 登记': 'Not Registered in PeeringDB',
  'PeeringDB 查询限流': 'PeeringDB Rate Limited',
  'PeeringDB 暂不可达': 'PeeringDB Unavailable',
  未公开: 'Unreported',
  '仅 IPv4': 'IPv4 Only',
  '仅 IPv6': 'IPv6 Only',
  '未连接（Down）': 'Down',
  '已连接（速率未上报）': 'Up (Speed Unreported)',
  '默认 IPv4': 'Default IPv4',
  '默认 IPv6': 'Default IPv6',
  '默认 IPv4 / IPv6': 'Default IPv4 / IPv6',
  已隐去: 'Redacted',
  '检测地址（脱敏）': 'Tested IP (Masked)',
  '路由宣告 ASN': 'Origin ASN',
  'RIR 网段登记标识（org）': 'RIR Org Handle',
  '区域互联网注册机构（RIR）': 'Regional Registry (RIR)',
  '注册国家 / GeoIP 投票': 'Registered Country / GeoIP Votes',
  '原生 / 广播判定': 'Native vs. Broadcast',
  所在城市: 'GeoIP City',
  时区: 'Timezone',
  'ASN 类型': 'ASN Usage Type',
  机构类型: 'Company Usage Type',
  使用场景分类: 'Usage Classification',
  未知: 'Unknown',
  '双 ISP': 'Dual ISP',
  '代理（Proxy）': 'Proxy',
  'Tor 出口': 'Tor Exit',
  '机房属性（Datacenter）': 'Datacenter',
  '滥用记录（Abuser）': 'Abuser',
  '自动化爬虫（Robot）': 'Crawler / Bot',
  '保留/未分配地址（Bogon）': 'Bogon',
  未命中: 'Clean',
  '25 端口封锁': 'Blocked (Port 25)',
  无可用地址: 'No Address',
  // Streaming Unlock
  可用: 'Unlocked',
  解锁: 'Unlocked',
  已解锁: 'Unlocked',
  支持: 'Unlocked',
  仅自制内容: 'Originals Only',
  仅网页端: 'Web Only',
  仅客户端: 'App Only',
  '可用（IDC）': 'Unlocked (IDC)',
  只读可用: 'Read-Only',
  触发人机验证: 'CAPTCHA Required',
  'IP 段禁止匿名编辑': 'IP range blocked from anonymous editing',
  '匿名编辑受限（只读可用）': 'Anonymous Edit Blocked (Read-Only OK)',
  不支持: 'Blocked',
  不可用: 'Blocked',
  未解锁: 'Blocked',
  结果未确定: 'Uncertain',
  'WAF 拦截': 'WAF Blocked',
  请求受限: 'Rate Limited',
  超时: 'Timed Out',
  无地址: 'No Address',
  原生: 'Native',
  'Bilibili 港澳台': 'Bilibili HK/MO/TW',
  // Bandwidth & Speedtest
  节点繁忙: 'Busy',
  不可达: 'Unreachable',
  无数据: 'No Data',
  跳过: 'Skipped',
  执行异常: 'Execution Fault',
  完成: 'Done',
  鉴权拒绝: 'Auth Rejected',
  下载: 'Download',
  上传: 'Upload',
  空载: 'Idle',
  下载中: 'Downloading',
  上传中: 'Uploading',
  电信: 'China Telecom',
  联通: 'China Unicom',
  移动: 'China Mobile',
  教育网: 'CERNET',
  广电: 'CBN',
  其他: 'Other',
  // Route ASN Operators (NextTrace Chinese labels)
  中国电信: 'China Telecom',
  '中国电信/CN2': 'China Telecom CN2',
  电信CN2: 'China Telecom CN2',
  '中国电信/骨干网': 'China Telecom Backbone',
  '电信/骨干网': 'China Telecom Backbone',
  中国电信国际: 'China Telecom Global',
  '中国电信（香港）': 'China Telecom (HK)',
  'chinatelecom.cn 电信': 'China Telecom',
  'chinatelecomglobal.com 电信': 'China Telecom Global',
  中国联通: 'China Unicom',
  '中国联通/骨干网': 'China Unicom Backbone',
  '联通/骨干网': 'China Unicom Backbone',
  '中国联通（香港）': 'China Unicom (HK)',
  '中国联通 CUII': 'China Unicom CUII',
  '联通 CUII': 'China Unicom CUII',
  'chinaunicom.cn 联通 CUII': 'China Unicom CUII',
  中国移动: 'China Mobile',
  '中国移动/基站WiFi': 'China Mobile',
  '中国移动/骨干网': 'China Mobile Backbone',
  '移动/骨干网': 'China Mobile Backbone',
  中国移动国际有限公司: 'China Mobile International',
  '中国移动（香港）': 'China Mobile (HK)',
  谷歌公司: 'Google',
  'Google/蜘蛛': 'Googlebot',
  日本电报电话公司: 'NTT',
  'NTT/骨干网': 'NTT Backbone',
  'GTT/骨干网': 'GTT Backbone',
  电讯盈科: 'PCCW Global',
  电讯盈科环球业务有限公司: 'PCCW Global',
  塔塔通信: 'Tata Communications',
  亚马逊公司: 'Amazon',
  亚马逊: 'Amazon',
  美国Cogent通信公司: 'Cogent Communications',
  '美国Level 3通信公司': 'Level 3 / Lumen',
  威瑞森通信: 'Verizon',
  '世纪互联（流明科技）': '21Vianet (Lumen)',
  巴帝电信: 'Bharti Airtel',
  特利亚电信公司: 'Telia / Arelion',
  天海信息科技: 'SkySea InfoTech',
  日本凯迪迪爱通信技术有限公司: 'KDDI',
  西班牙电信集团: 'Telefónica',
  澳大利亚电讯国际有限公司: 'Telstra International',
  越南互联网络信息中心: 'VNNIC',
  日本网络信息中心: 'JPNIC',
  中华电信股份有限公司: 'Chunghwa Telecom',
  是方电讯股份有限公司: 'Chief Telecom',
  软银集团: 'SoftBank',
  日本软银: 'SoftBank',
  欧洲地区: 'Europe',
  亚太地区: 'Asia-Pacific',
  北美地区: 'North America',
  // Synthetic fixture fallbacks
  立即购买: 'Order Now',
  待填写: 'TBD',
};

const CITY_EXACT_EN: Record<string, string> = Object.fromEntries(CN_CITIES);

function translateUsageLabels(input: string): string {
  return input
    .replaceAll('住宅宽带（Residential）', 'Residential')
    .replaceAll('商业网络（Business）', 'Business')
    .replaceAll('数据中心（Hosting）', 'Hosting / Datacenter')
    .replaceAll('移动网络（Mobile）', 'Mobile')
    .replaceAll('教育网络（Education）', 'Education')
    .replaceAll('政府网络（Government）', 'Government')
    .replaceAll('内容分发（CDN）', 'CDN')
    .replaceAll('（双 ISP）', ' (Dual ISP)');
}

function translateUptimeFragment(input: string): string {
  return input
    .replace(/(\d+)\s*天\s*(\d+)\s*小时\s*(\d+)\s*分/g, '$1d $2h $3m')
    .replace(/(\d+)\s*小时\s*(\d+)\s*分/g, '$1h $2m')
    .replace(/^(\d+)\s*分(\s*\(Host\))?$/g, '$1m$2');
}

export function translateTableCell(
  cell: string,
  sectionTitleZh: string,
  headerZh: string,
): string {
  const trimmed = cell.trim();
  if (!trimmed || !/[\p{Script=Han}，、（）]/u.test(trimmed)) return cell;
  if (EXACT_CELLS_EN[trimmed]) return EXACT_CELLS_EN[trimmed];
  if (CITY_EXACT_EN[trimmed]) return CITY_EXACT_EN[trimmed];

  let out = trimmed;

  // Specific TCP Latency node column
  if (sectionTitleZh === 'TCP 延迟测试' && headerZh === '节点') {
    return translateCityCarrierName(out);
  }

  // Specific TCP Latency ASN / Port fallback
  if (sectionTitleZh === 'TCP 延迟测试' && headerZh === '网络 / 端口') {
    return out
      .replace(/·\s*电信$/, '· China Telecom')
      .replace(/·\s*联通$/, '· China Unicom')
      .replace(/·\s*移动$/, '· China Mobile')
      .replace(/·\s*教育网$/, '· CERNET')
      .replace(/·\s*广电$/, '· CBN')
      .replace(/·\s*其他$/, '· Global');
  }

  // Route table operator fallback
  if (
    (sectionTitleZh === '路由追踪' ||
      sectionTitleZh === 'TCP 大包回程路由' ||
      sectionTitleZh === '去程路由追踪') &&
    headerZh === '运营商'
  ) {
    const bracketMatch = out.match(/^(.*?)\s*(\[[^\]]+\])$/);
    if (bracketMatch) {
      const base =
        EXACT_CELLS_EN[bracketMatch[1].trim()] ?? bracketMatch[1].trim();
      return `${base} ${bracketMatch[2]}`;
    }
  }

  // System Info dynamic values
  out = out
    .replace(
      /^([A-Z0-9_-]+)（CPU 虚拟化特征\s*([^）]+)）$/,
      '$1 (CPU virt flag: $2)',
    )
    .replaceAll('CFS 配额 ', 'CFS quota ')
    .replaceAll('配额无额外限制', 'unthrottled quota')
    .replaceAll('AES 指令集可用', 'AES-NI enabled')
    .replaceAll('AES 指令集未开启', 'AES-NI disabled')
    .replaceAll('AES 状态未知', 'AES unknown')
    .replaceAll('AES 可用', 'AES enabled')
    .replaceAll('AES 未开启', 'AES disabled')
    .replace(/进程可用\s*(\d+|—)/g, 'usable $1')
    .replace(/虚拟化\s+([A-Za-z0-9_-]+)/g, 'virt $1')
    .replaceAll('虚拟磁盘', 'Virtual disk')
    .replace(
      /（总计\s*([^，]+)，已用\s*([^，]+)，可用\s*([^）]+)）/g,
      ' (total $1, used $2, free $3)',
    )
    .replace(/（采样已用\s*([^）]+)）/g, ' ($1 used at sample)')
    .replace(/系统可见\s+/g, 'usable ')
    .replace(/（已用\s*([^）]+)）/g, ' ($1 used)')
    .replace(/（(\d+)\s*条\s*([^）]+)）/g, ' ($1x $2)')
    .replaceAll('无 ECC', 'No ECC')
    .replaceAll('奇偶校验（Parity）', 'Parity')
    .replaceAll('单比特纠错 ECC（SECDED）', 'Single-bit ECC (SECDED)')
    .replaceAll('多比特纠错 ECC（Multi-bit）', 'Multi-bit ECC')
    .replaceAll('CRC 校验', 'CRC')
    .replace(
      /EDAC 已纠正 CE (\d+) 次，未纠正 UE (\d+) 次/g,
      'EDAC CE: $1, UE: $2',
    )
    .replace(/固件\s+/g, 'FW ')
    .replace(/接口\s+/g, 'Interface ')
    .replaceAll('（宿主机）', ' (Host)')
    .replaceAll('虚拟机', 'VM')
    .replaceAll('容器', 'container')
    .replace(
      /^([\p{Script=Han}A-Za-z0-9\s/·-]+?)\s*[（(](\d+:\d+\s*\/\s*[\d.]+\s*s)[）)]$/u,
      (_m, stage, ts) => {
        const key = String(stage).trim();
        const mapped =
          EN_SECTION_TITLES[key] ??
          EXACT_HEADINGS_EN[key] ??
          {
            环境初始化: 'Host Setup',
            'iperf3 国际测速': 'iperf3 Global Speedtest',
            泰尔国内测速: 'Taier Mainland Speedtest',
            'fio 磁盘读写': 'fio Disk I/O',
            'BGP 路径观测': 'BGP Path Visibility',
            'NAT 行为探测': 'NAT Discovery',
            内存测试: 'Memory Benchmark',
          }[key] ??
          key;
        return `${mapped} (${ts})`;
      },
    )
    .replace(/^额定\s+(.+)$/, 'Rated $1');

  out = translateUptimeFragment(out);

  // Disk & Filesystem dynamic values
  out = out
    .replace(
      /zfs（池\s*([^，]+)，挂载\s*([^·，]+)(?:\s*·\s*测试目录)?，([^）]+)）/g,
      (_m, pool, mnt, avail) => {
        const hasTest = out.includes('· 测试目录');
        const availEn = String(avail)
          .replace(/^可用\s+(.+)$/, '$1 free')
          .replace('容量未知', 'size unknown');
        return `zfs (pool ${pool}, mount ${mnt.trim()}${hasTest ? ' · test dir' : ''}, ${availEn})`;
      },
    )
    .replace(
      /([A-Za-z0-9_.-]+)（挂载\s*([^·，]+)(?:\s*·\s*测试目录)?，([^）]+)）/g,
      (full, fs, mnt, avail) => {
        const hasTest = full.includes('· 测试目录');
        const availEn = String(avail)
          .replace(/^可用\s+(.+)$/, '$1 free')
          .replace('容量未知', 'size unknown');
        return `${fs} (mount ${mnt.trim()}${hasTest ? ' · test dir' : ''}, ${availEn})`;
      },
    )
    .replaceAll('swap 交换分区', 'swap partition')
    .replace(/ZFS 池成员（([^）]+)）/g, 'ZFS pool member ($1)')
    .replaceAll('RAID 阵列卷', 'RAID logical volume')
    .replaceAll('RAID 直通盘', 'RAID JBOD/pass-through')
    .replaceAll('RAID 通道未知', 'RAID unknown mode')
    .replace(/RAID 槽位 \[([^\]]+)\]/g, 'RAID Slot [$1]')
    .replace(
      /重映射\s*([^\s/]+)\s*\/\s*待定\s*([^\s·]+)/g,
      'Realloc $1 / Pending $2',
    )
    .replaceAll('返回无法解析', 'unparsable output')
    .replaceAll('无法打开设备', 'cannot open device')
    .replaceAll('参数被拒绝', 'arguments refused')
    .replace(/读取失败（([^）]+)）/g, 'Read failed ($1)')
    .replace(/超时（(\d+)\s*s）/g, 'Timed out ($1 s)');

  // Network & BGP dynamic values
  out = out
    .replace(/\b网桥\s+/g, 'Bridge ')
    .replace(/\b上层接口\s+/g, 'Master ')
    .replace(/（(\d+)\s*个对等体）/g, ' ($1 peers)')
    .replace(
      /^共 (\d+) 个（上游 (\d+) \/ 对等 (\d+) \/ 下游 (\d+)）$/,
      '$1 total ($2 upstreams / $3 peers / $4 downstreams)',
    )
    .replace(/^已登记(?=\s*·)/, 'Registered')
    .replace(/共址机房 (\d+) 处/g, '$1 colocation facilities')
    .replace(/接入 IXP (\d+) 处/g, '$1 IXPs');

  // IP Reputation dynamic values
  out = translateUsageLabels(out);
  out = out
    .replace(/^原生 IP（([^）]+)）$/, 'Native IP ($1)')
    .replace(
      /^广播 IP（注册地\s*([^，]+)，定位\s*([^）]+)）$/,
      'Broadcast IP (registered $1, GeoIP $2)',
    )
    .replaceAll('极高风险', 'Very High Risk')
    .replaceAll('中等风险', 'Medium Risk')
    .replaceAll('中风险', 'Medium Risk')
    .replaceAll('高风险', 'High Risk')
    .replaceAll('低风险', 'Low Risk')
    .replaceAll('未见扫描记录', 'Not Observed')
    .replaceAll('未观测到扫描噪声', 'Not Observed')
    .replaceAll('良性服务节点', 'Benign Service')
    .replaceAll('恶意活动标记', 'Malicious')
    .replaceAll('未分类', 'Unknown')
    .replace(
      /（Noise:\s*(是|否)，RIOT:\s*(是|否)）/g,
      (_m, n, r) =>
        ` (Noise: ${n === '是' ? 'Yes' : 'No'}, RIOT: ${r === '是' ? 'Yes' : 'No'})`,
    )
    .replace(
      /开放端口\s*(\d+)，已知漏洞\s*(\d+)（(已标记风险|未标记风险)）/g,
      (_m, p, v, f) =>
        `${p} open ports, ${v} CVEs (${f === '已标记风险' ? 'flagged' : 'unflagged'})`,
    )
    .replace(/^返回异常（(.+)）$/, 'Unexpected ($1)')
    .replace(
      /^命中（(.+)）$/,
      (_m, list) => `Flagged (${String(list).replaceAll('、', ', ')})`,
    )
    .replace(/^可达（SMTP\s*(.+)）$/, 'Deliverable (SMTP $1)')
    .replace(/^远端拒绝（SMTP\s*(.+)）$/, 'Rejected (SMTP $1)')
    .replace(/^响应异常（(.+)）$/, 'Unexpected ($1)');

  // Speedtest & TCP Latency dynamic values
  out = out
    .replace(/^错误（(.+)）$/, 'Error ($1)')
    .replace(
      /^失败（(.+)）$/,
      (_m, r) => `Failed (${String(r).replace('未知错误', 'unknown error')})`,
    )
    .replace(
      /^(下载|上传)\s*·\s*(\d+)\s*线程$/,
      (_m, dir, th) =>
        `${dir === '下载' ? 'Download' : 'Upload'} · ${th} ${Number(th) === 1 ? 'Thread' : 'Threads'}`,
    )
    .replace(
      /^100% 丢包（([^）]+)）(.*)$/,
      (_m, ratio, rest) =>
        `100% loss (${ratio})${String(rest).replace('· 备用', '· fallback')}`,
    )
    .replace(/\s*·\s*备用$/, ' · fallback');

  // Normalize remaining fullwidth punctuation & CJK list separators in data cells
  out = out
    .replace(/（([^（）]+)）/g, ' ($1)')
    .replace(/（([^（）]+)）/g, ' ($1)')
    .replaceAll('、', ', ')
    .replaceAll('；', '; ')
    .replaceAll('，', ', ')
    .replace(/\s{2,}/g, ' ')
    .trim();

  return out;
}

const TCPING_SCOPE_EN: Record<string, string> = {
  中国大陆常规: 'Mainland China Standard',
  中国大陆优化: 'Mainland China Premium',
  国际节点: 'Global Endpoints',
  全部节点: 'All Endpoints',
  默认: 'Default',
  '': 'All Groups',
};

const TRACE_ERR_EN: Record<string, string> = {
  '未找到可用测速/探测节点': 'no probe endpoint available',
  节点标识无效: 'invalid node ID',
  返回格式无法解析: 'unparsable response',
  未解析到目标地址: 'target address unresolved',
  '目标 URL 无效': 'invalid target URL',
  目标区域不可用: 'target region unavailable',
};

function translateRouteStatusSentence(input: string): string {
  let out = input.trim();
  let prefix = '';

  const cacheMatch = out.match(
    /^命中缓存节点：(<code>[\s\S]*?<\/code>)[。.]\s*([\s\S]*)$/,
  );
  if (cacheMatch) {
    prefix = `Resolved cache node: ${cacheMatch[1]}. `;
    out = cacheMatch[2].trim();
  }

  const tcpMatch = out.match(/^TCP 端口 (\d+)，(\d+) 字节探测包：([\s\S]*)$/);
  if (tcpMatch) {
    prefix += `TCP port ${tcpMatch[1]}, ${tcpMatch[2]}-byte probe: `;
    out = tcpMatch[3].trim();
  }

  if (out === '已到达目标。') {
    return `${prefix}Target reached.`;
  }
  if (out === '未到达目标，以下是实际收到的应答。') {
    return `${prefix}Target not reached; answered intermediate hops are shown below.`;
  }
  const fragMatch = out.match(
    /^在第 (\d+) 跳因需要分片停止(?:，路由器最大允许 (\d+) 字节)?。$/,
  );
  if (fragMatch) {
    const mtu = fragMatch[2] ? ` (router MTU ${fragMatch[2]} bytes)` : '';
    return `${prefix}Stopped at hop ${fragMatch[1]} due to fragmentation needed${mtu}.`;
  }
  const unavFetch = out.match(/^目标不可用（无法拉取目标节点：([\s\S]+)）。$/);
  if (unavFetch) {
    return `${prefix}Target unavailable (failed to fetch endpoint: ${unavFetch[1]}).`;
  }
  const unavRead = out.match(/^目标不可用（无法读取目标节点：([\s\S]+)）。$/);
  if (unavRead) {
    return `${prefix}Target unavailable (failed to read endpoint: ${unavRead[1]}).`;
  }
  const unavGen = out.match(/^目标不可用（([\s\S]+)）。$/);
  if (unavGen) {
    return `${prefix}Target unavailable (${TRACE_ERR_EN[unavGen[1]] ?? unavGen[1]}).`;
  }
  if (out === '探测失败（无响应）。') {
    return `${prefix}Probe failed (no response).`;
  }
  const failGen = out.match(/^探测失败（([\s\S]+)）。$/);
  if (failGen) {
    return `${prefix}Probe failed (${failGen[1]}).`;
  }
  if (out === '未知状态。') {
    return `${prefix}Unknown status.`;
  }
  return prefix ? `${prefix}${out}` : input;
}

export function translateBenchmarkParagraphHtml(
  html: string,
  sectionTitleZh: string,
): string {
  const trimmed = html.trim();
  if (!/[\p{Script=Han}]/u.test(trimmed)) return html;

  // Route notes
  if (
    sectionTitleZh === '路由追踪' ||
    sectionTitleZh === 'TCP 大包回程路由' ||
    sectionTitleZh === '去程路由追踪'
  ) {
    const icmpSum = trimmed.match(
      /^从被测机向外发送 ICMP 探测：([\s\S]+?)。RTT 是每个应答地址的最小往返时间；星号表示无应答；连续无应答显示为跳数范围。$/,
    );
    if (icmpSum) {
      const parts = icmpSum[1].split('；').map((part) => {
        const m = part.match(
          /^共 (\d+) 个 (IPv[46]) 目标，(\d+) 个到达，(\d+) 个未到达$/,
        );
        return m
          ? `${m[1]} ${m[2]} targets (${m[3]} reached, ${m[4]} unreached)`
          : part;
      });
      return `Outbound ICMP traceroute from the host under test: ${parts.join('; ')}. RTT reflects the minimum round-trip time per responder; asterisks (*) denote silent hops, collapsed into hop ranges when consecutive.`;
    }

    const tcpSum = trimmed.match(
      /^针对中国境内 (\d+) 个目标发送 (\d+) 字节 TCP SYN 大包探测，用于对照大小包是否走不同回程路径：(\d+) 个到达目标，(\d+) 个未收到目标端口应答（展示已应答的途经路由跳点）。$/,
    );
    if (tcpSum) {
      return `${tcpSum[2]}-byte large-packet TCP SYN return-route probes toward ${tcpSum[1]} Mainland China targets (verifying whether large payloads take a different return path than ICMP): ${tcpSum[3]} reached target port, ${tcpSum[4]} received no target-port reply (intermediate answered hops shown).`;
    }

    return translateRouteStatusSentence(trimmed);
  }

  // System Info paragraphs
  const benchVmIntro = trimmed.match(
    /^lowendaff-bench ([^\s]+) 完成 (\d+) 个测试组，用时 (\d+) 分 (\d+) 秒。运行环境为 ([\s\S]+?)（([^）]+)）。以下均为本机本轮读数。$/,
  );
  if (benchVmIntro) {
    const envEn = benchVmIntro[5]
      .replaceAll('虚拟机', 'VM')
      .replaceAll('容器', 'container');
    return `lowendaff-bench ${benchVmIntro[1]} completed ${benchVmIntro[2]} benchmark suites in ${benchVmIntro[3]}m ${benchVmIntro[4]}s on ${envEn} (${benchVmIntro[6]}). All figures below come from this single run.`;
  }

  const benchDedIntro = trimmed.match(
    /^lowendaff-bench ([^\s]+) 完成 (\d+) 个测试组，用时 (\d+) 分 (\d+) 秒。系统未检测到虚拟化（([^）]+)）。以下均为本机本轮读数。$/,
  );
  if (benchDedIntro) {
    return `lowendaff-bench ${benchDedIntro[1]} completed ${benchDedIntro[2]} benchmark suites in ${benchDedIntro[3]}m ${benchDedIntro[4]}s on bare metal with no hypervisor detected (${benchDedIntro[5]}). All figures below come from this single run.`;
  }

  const telIntro = trimmed.match(
    /^测试全程每 ([\d.]+) 秒记录一次 CPU 状态，共 (\d+) 个样本：$/,
  );
  if (telIntro) {
    return `CPU steal (%st) and softirq (%si) sampled every ${telIntro[1]}s throughout the benchmark (${telIntro[2]} samples total):`;
  }

  const sbMem = trimmed.match(
    /^sysbench ([^；]+)；按线程数比较同一块大小下的读写。$/,
  );
  if (sbMem) {
    return `sysbench ${sbMem[1]}; comparing read and write throughput across thread counts at fixed block size.`;
  }

  const streamMatch = trimmed.match(
    /^STREAM ([^，]+)，每个数组 (\d+) 百万个元素；以下是各内核的最佳带宽。(由于测试数组规模未超过三级缓存的 4 倍（below_rule），读数受大容量 L3 缓存加速影响，不能直接代表纯主存带宽。)?$/,
  );
  if (streamMatch) {
    const extra = streamMatch[3]
      ? ' Note: Array size did not exceed 4x L3 cache (below_rule), so results reflect L3 cache acceleration rather than pure DRAM bandwidth.'
      : '';
    return `STREAM ${streamMatch[1]} (${streamMatch[2]}M elements per array); best bandwidth per kernel reported below.${extra}`;
  }

  if (
    sectionTitleZh === '系统信息' &&
    (trimmed.includes('实测读数') ||
      trimmed.includes('延迟读数') ||
      trimmed.includes('被报告标为不适用'))
  ) {
    const parts = trimmed
      .replace(/。$/, '')
      .split('；')
      .map((clause) => {
        if (clause === '本轮 L1–L3 与主存层级均有实测读数') {
          return 'Measured across all L1–L3 cache levels and main memory';
        }
        const missM = clause.match(/^本轮没有 (.+) 延迟读数$/);
        if (missM) {
          return `No latency reading recorded for ${missM[1].replaceAll('、', ', ')}`;
        }
        const naM = clause.match(/^(.+) 被报告标为不适用$/);
        if (naM) {
          const itemsEn = naM[1]
            .replaceAll('NUMA 跨节点内存', 'NUMA memory')
            .replaceAll('SMART 磁盘健康', 'SMART disk health')
            .replaceAll('、', ', ');
          return `${itemsEn} marked not applicable on this platform`;
        }
        return clause;
      });
    return `${parts.join('; ')}.`;
  }

  const smbiosCount = trimmed.match(/^共检测到 (\d+) 个内存插槽，([\s\S]+)。$/);
  if (smbiosCount) {
    const details = smbiosCount[2]
      .split('，')
      .map((s) =>
        s
          .replace(/^已启用 (\d+) 条$/, '$1 populated')
          .replace(/^空置 (\d+) 个$/, '$1 empty')
          .replace(/^已插未启用 (\d+) 个$/, '$1 disabled'),
      )
      .join(', ');
    return `${smbiosCount[1]} SMBIOS memory slots detected: ${details}.`;
  }

  const smbiosWarn = trimmed.match(
    /^注意：插槽 (.+) 检测到内存模块信息但处于未启用（Disabled）状态，建议核查内存条状态或主板通道。$/,
  );
  if (smbiosWarn) {
    return `Warning: Slots ${smbiosWarn[1].replaceAll('、', ', ')} report DIMM presence but are currently Disabled; verify module seating or memory channel status.`;
  }

  if (
    trimmed ===
    '末级缓存容量未能从系统读取，按默认缓存规模估算跨节点测试工作集。'
  ) {
    return 'Last-level cache size was not exposed by the OS; cross-node working set estimated from default cache sizing.';
  }

  // CPU Benchmark paragraphs
  const gbLink = trimmed.match(
    /^<a href="([^"]+)"([^>]*)>查看本次 Geekbench 成绩<\/a>$/,
  );
  if (gbLink) {
    return `<a href="${gbLink[1]}"${gbLink[2]}>View Geekbench Result</a>`;
  }
  const gbSwap = trimmed.match(
    /^运行条件：工具为本项启用了 ([\d.]+) GiB 临时 swap。$/,
  );
  if (gbSwap) {
    return `Run note: Benchmark enabled a temporary ${gbSwap[1]} GiB swap file for this suite.`;
  }
  if (trimmed === '运行条件：可用内存低于推荐阈值且未能启用临时 swap。') {
    return 'Run note: Available RAM was below the recommended threshold and temporary swap could not be enabled.';
  }
  const gbOomSwap = trimmed.match(
    /^本轮因内存不足（OutOfMemory，工具已启用 ([\d.]+) GiB 临时 swap）未能完成跑分。$/,
  );
  if (gbOomSwap) {
    return `Did not complete due to OutOfMemory (even with ${gbOomSwap[1]} GiB temporary swap enabled).`;
  }
  if (trimmed === '本轮因内存不足（OutOfMemory）未能完成跑分。') {
    return 'Did not complete due to OutOfMemory.';
  }
  const gbFail = trimmed.match(/^本轮未能完成跑分（(.+)）。$/);
  if (gbFail) {
    return `Did not complete (${gbFail[1]
      .replace('执行异常', 'execution fault')
      .replace(/执行超时\s*(\d+)s/, 'timed out after $1s')}).`;
  }
  const pmMatch = trimmed.match(
    /^CPU Mark 为 ([\d.]+)，单线程子项为 ([\d.]+)。各子项不相加。$/,
  );
  if (pmMatch) {
    return `Composite CPU Mark: ${pmMatch[1]}; Single-Thread rating: ${pmMatch[2]}. Subtest scores are not additive.`;
  }
  if (trimmed === '仅记录本轮短时压力结果，不外推长期满载稳定性。') {
    return 'Reflects short-duration stress testing during this benchmark window only; does not extrapolate 24/7 sustained thermal stability.';
  }

  // Disk Benchmark paragraphs
  const raidMatch = trimmed.match(/^检测到阵列控制器：([\s\S]+)。$/);
  if (raidMatch) {
    const ctrl = raidMatch[1]
      .replaceAll('阵列卷', 'logical volume')
      .replaceAll('直通盘', 'JBOD/pass-through')
      .replaceAll('通道未知', 'unknown mode')
      .replace(/驱动\s+/g, 'driver ')
      .replaceAll('关联设备：', 'attached drives: ')
      .replaceAll('、', ', ')
      .replaceAll('，', ', ')
      .replaceAll('；', '; ')
      .replace(/（([^（）]+)）/g, ' ($1)');
    return `RAID controller detected: ${ctrl}.`;
  }
  const smartLeft = trimmed.match(
    /^注意：smartctl 创建的临时设备节点未能自动清理：([\s\S]+)。$/,
  );
  if (smartLeft) {
    return `Note: Temporary device nodes created by smartctl were not cleaned up automatically: ${smartLeft[1].replaceAll('、', ', ').replace(/（([^（）]+)）/g, ' ($1)')}.`;
  }
  const fioMatch = trimmed.match(
    /^测试文件大小为 ([\d.]+ MiB)。带宽保留工具原始单位 KiB\/s。(?:ZFS 空间膨胀预估需至少 ([\d.]+ MiB) 可用空间。)?$/,
  );
  if (fioMatch) {
    const zfs = fioMatch[2]
      ? ` Estimated ZFS slack requires at least ${fioMatch[2]} of free pool space.`
      : '';
    return `Test file size: ${fioMatch[1]}. Bandwidth reported in native fio units (KiB/s).${zfs}`;
  }
  const fioLowSpace = trimmed.match(
    /^本轮因测试目录剩余可用空间不足 ([\d.]+ GiB)（实测仅余 ([\d.]+ GiB)）自动跳过跑分。$/,
  );
  if (fioLowSpace) {
    return `Skipped automatically because the test directory had less than ${fioLowSpace[1]} of free space (only ${fioLowSpace[2]} available).`;
  }
  const fioSkipped = trimmed.match(/^本轮自动跳过跑分（([\s\S]+)）。$/);
  if (fioSkipped) {
    return `Skipped automatically (${fioSkipped[1].replace('条件不满足', 'precondition not met')}).`;
  }

  // Network Info paragraphs
  const pcieDeg = trimmed.match(
    /^注意：网卡 (.+) 当前 PCIe 链路协商速率或通道数低于硬件规格上限（pcie_degraded），高带宽传输可能受插槽通道限制。$/,
  );
  if (pcieDeg) {
    return `Warning: NIC ${pcieDeg[1].replaceAll('、', ', ')} negotiated PCIe link speed or lane width below its hardware maximum (pcie_degraded); peak throughput may be slot-limited.`;
  }
  if (
    sectionTitleZh === '网络信息' &&
    (trimmed.includes('公网 IPv4') || trimmed.includes('无可用 IPv4'))
  ) {
    return trimmed
      .replace(
        /公网 IPv4（(<code>[\s\S]*?<\/code>)）可达/g,
        'Public IPv4 ($1) reachable',
      )
      .replace(
        '本次采样本机无可用 IPv4 公网连接',
        'No public IPv4 connectivity during this run',
      )
      .replace(
        /公网 IPv6（(<code>[\s\S]*?<\/code>)）可达/g,
        'Public IPv6 ($1) reachable',
      )
      .replace(
        '本次采样本机无可用 IPv6 路由',
        'No global IPv6 route configured during this run',
      )
      .replace('；', '; ')
      .replace(
        '。Virtio 等虚拟网卡不报告物理链路协商速率。',
        '. Paravirtualized NICs (such as virtio) do not report physical link speed.',
      )
      .replace(
        '。网口的协商速率不等于公网吞吐。',
        '. Physical NIC link speed does not imply upstream transit commit.',
      );
  }

  // IP Reputation paragraphs
  const dnsblMatch = trimmed.match(
    /^DNSBL 黑名单共查询 (\d+) 家：命中 (\d+) 家（([^）]+)），另有 (\d+) 家拒绝查询。$/,
  );
  if (dnsblMatch) {
    const listed =
      dnsblMatch[3] === '无命中'
        ? 'none listed'
        : dnsblMatch[3].replaceAll('、', ', ');
    return `DNSBL blacklists queried: ${dnsblMatch[1]} (${dnsblMatch[2]} listed: ${listed}; ${dnsblMatch[4]} refused query).`;
  }
  const ipNotes = trimmed.match(/^数据源备注：([\s\S]+)。$/);
  if (ipNotes) {
    return `Provider notes: ${ipNotes[1].replaceAll('：', ': ').replaceAll('；', '; ')}.`;
  }

  // Regional Bandwidth paragraphs
  const iperfIntro = trimmed.match(
    /^iperf3 ([^，]+)，(\d+) 条并发流，每次 (\d+) 秒。上传和下载均以本机为参照。$/,
  );
  if (iperfIntro) {
    return `iperf3 ${iperfIntro[1]}, ${iperfIntro[2]} parallel streams, ${iperfIntro[3]}s per direction. Upload and download are relative to the server under test.`;
  }
  const taierIntro = trimmed.match(
    /^(\d+) 条并发流，每次 (\d+) 秒；仅 state 为 measured 的节点记入有效吞吐。$/,
  );
  if (taierIntro) {
    return `${taierIntro[1]} parallel streams, ${taierIntro[2]}s per direction; only endpoints completing in measured state report throughput.`;
  }

  // Cloudflare Speedtest paragraphs
  const cfIntro = trimmed.match(
    /^(IPv[46])，接入点 ([\s\S]+?)；服务端识别客户端 ASN 为 ([^、]+)、地址库归属为 ([\s\S]+?)，并发数 (\S+)。$/,
  );
  if (cfIntro) {
    return `${cfIntro[1]} via Cloudflare PoP ${cfIntro[2]}; client identified as ${cfIntro[3]} (${cfIntro[4]}), concurrency ${cfIntro[5]}.`;
  }
  const cfUdp = trimmed.match(/^UDP 测试目标：(<code>[\s\S]+?<\/code>)。$/);
  if (cfUdp) {
    return `UDP STUN target: ${cfUdp[1]}.`;
  }
  const cfGrade = trimmed.match(
    /^工具给出的缓冲膨胀评级为 ([^（]+)（([^）]+)），吞吐稳定性评级为 ([^（]+)（变异系数 ([^）]+)）。$/,
  );
  if (cfGrade) {
    return `Bufferbloat grade: ${cfGrade[1]} (${cfGrade[2]}); throughput stability grade: ${cfGrade[3]} (CV ${cfGrade[4]}).`;
  }

  // Apple CDN Speedtest paragraphs
  const appleIntro = trimmed.match(
    /^选中节点 (<code>[\s\S]+?<\/code>)（(<code>[\s\S]+?<\/code>)，DoH 探测 RTT ([^）]+)）；(\d+) 轮测试累计传输流量 ([^（]+)（([^）]+)）。$/,
  );
  if (appleIntro) {
    return `Selected endpoint ${appleIntro[1]} (${appleIntro[2]}, DoH probe RTT ${appleIntro[3]}); ${appleIntro[4]} rounds transferred ${appleIntro[5]} (${appleIntro[6]}) total.`;
  }

  // TCP Latency paragraphs
  const tcpingIntro = trimmed.match(
    /^非特权 TCP 握手延迟探测（每目标 (\S+) 次，范围：([^）]*?)）：共 (\d+) 条记录（([\s\S]+)）。$/,
  );
  if (tcpingIntro) {
    const rawScope = tcpingIntro[2].trim();
    const hasAllTargets = rawScope.includes('· 全量目标');
    const cleanScope = rawScope.replace(/\s*·\s*全量目标$/, '').trim();
    const scopeParts = cleanScope
      ? cleanScope
          .split('、')
          .map((g) => TCPING_SCOPE_EN[g.trim()] ?? g.trim())
          .join(', ')
      : '';
    const scopeStr = [scopeParts, hasAllTargets ? 'all targets' : '']
      .filter(Boolean)
      .join(' · ');
    const summaryStr = tcpingIntro[4]
      .split('，')
      .map((s) =>
        s
          .replace(/^(\d+) 个完成$/, '$1 completed')
          .replace(/^(\d+) 个全丢包$/, '$1 100% packet loss')
          .replace(/^(\d+) 个探测失败$/, '$1 failed'),
      )
      .join(', ');
    return `Unprivileged TCP SYN-ACK handshake latency (${tcpingIntro[1]} probes per target${scopeStr ? `, scope: ${scopeStr}` : ''}): ${tcpingIntro[3]} endpoints (${summaryStr}).`;
  }

  // Fallback affiliate disclosure (for synthetic fixtures without en.buyMarkdown)
  if (trimmed === '这是推广链接，通过该链接购买，本站可能获得佣金。') {
    return 'Affiliate disclosure: We may earn a commission if you purchase through these links.';
  }

  return html;
}

function translateImageAlt(alt: string): string {
  return alt
    .replaceAll('BGP 透视', 'BGP Visibility')
    .replaceAll('原作者测评配图', 'Benchmark Screenshot');
}

export interface LocalizeReviewPostContext {
  recordId?: string;
  purchaseUrl?: string;
  affiliate?: boolean;
  en?: {
    buyMarkdown?: string;
    verdictMarkdown?: string;
  };
}

export function localizeReviewForEn(
  review: Review,
  postData: LocalizeReviewPostContext = {},
): Review {
  const enBuyBlocks = postData.en?.buyMarkdown
    ? (parseReadableReview(
        `---\n{}\n---\n\n## 买\n\n${postData.en.buyMarkdown}\n`,
        {
          format: 'review-markdown',
          recordId: postData.recordId ?? review.id,
          purchaseUrl: postData.purchaseUrl,
          affiliate: postData.affiliate,
        },
        `${review.id}-en-buy`,
      ).sections[0]?.blocks ?? [])
    : null;

  const enVerdictBlocks = postData.en?.verdictMarkdown
    ? (parseReadableReview(
        `---\n{}\n---\n\n## 评\n\n${postData.en.verdictMarkdown}\n`,
        {
          format: 'review-markdown',
          recordId: postData.recordId ?? review.id,
          purchaseUrl: postData.purchaseUrl,
          affiliate: postData.affiliate,
        },
        `${review.id}-en-verdict`,
      ).sections[0]?.blocks ?? [])
    : null;

  const localizedSections: ReviewSection[] = review.sections.map((sec) => {
    const titleZh = sec.title;
    const titleEn = EN_SECTION_TITLES[titleZh] ?? titleZh;

    if (titleZh === '买' && enBuyBlocks) {
      return {
        ...sec,
        title: titleEn,
        blocks: enBuyBlocks as ReviewBlock[],
      };
    }
    if (titleZh === '评' && enVerdictBlocks) {
      return {
        ...sec,
        title: titleEn,
        blocks: enVerdictBlocks as ReviewBlock[],
      };
    }

    const blocks: ReviewBlock[] = sec.blocks.map((b) => {
      if (b.type === 'heading' && typeof b.text === 'string') {
        return {
          ...b,
          text: translateBenchmarkHeading(b.text),
        };
      }
      if (b.type === 'table' && b.headers && b.rows) {
        const origHeaders = b.headers;
        return {
          ...b,
          headings: b.headings?.map(translateBenchmarkHeading),
          headers: origHeaders.map(translateTableHeader),
          rows: b.rows.map((row) =>
            row.map((cell, colIdx) =>
              translateTableCell(cell, titleZh, origHeaders[colIdx] ?? ''),
            ),
          ),
        };
      }
      if (b.type === 'code') {
        return {
          ...b,
          headings: b.headings?.map(translateBenchmarkHeading),
        };
      }
      if (
        (b.type === 'paragraph' || b.type === 'quote') &&
        typeof b.html === 'string'
      ) {
        return {
          ...b,
          html: translateBenchmarkParagraphHtml(b.html, titleZh),
        };
      }
      if (b.type === 'image') {
        return {
          ...b,
          alt: b.alt ? translateImageAlt(b.alt) : b.alt,
        };
      }
      return b;
    });

    return {
      ...sec,
      title: titleEn,
      blocks,
    };
  });

  if (
    enBuyBlocks &&
    !localizedSections.some((s) => s.title === EN_SECTION_TITLES['买'])
  ) {
    localizedSections.unshift({
      id: `${review.id}-en-buy`,
      title: EN_SECTION_TITLES['买'],
      blocks: enBuyBlocks as ReviewBlock[],
    });
  }
  if (
    enVerdictBlocks &&
    !localizedSections.some((s) => s.title === EN_SECTION_TITLES['评'])
  ) {
    const insertIdx = localizedSections.findIndex(
      (s) => s.title === EN_SECTION_TITLES['买'],
    );
    localizedSections.splice(insertIdx >= 0 ? insertIdx + 1 : 0, 0, {
      id: `${review.id}-en-verdict`,
      title: EN_SECTION_TITLES['评'],
      blocks: enVerdictBlocks as ReviewBlock[],
    });
  }

  return {
    ...review,
    sections: localizedSections as Review['sections'],
  };
}
