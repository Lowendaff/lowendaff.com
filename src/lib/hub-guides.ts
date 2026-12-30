import type { Locale } from './i18n.ts';
import type { ReviewType } from './review-types.ts';
import type { FaqEntry } from './seo.ts';

export interface HubGuideTier {
  label: string;
  badge: string;
  detail: string;
}

export interface HubDecisionGuide {
  heading: string;
  intro: string;
  tiers: HubGuideTier[];
}

export interface CuratedHubContent {
  seoTitle: string;
  description: string;
  lead: string;
  guide: HubDecisionGuide;
  faqs: FaqEntry[];
}

export interface HubContentStats {
  count: number;
  countryCount: number;
  providerCount: number;
  cities: string[];
  lowestUsdMonthly?: string;
  hasMixedReviewTypes?: boolean;
}

export function buildCuratedTypeHubContent(
  type: ReviewType,
  stats: HubContentStats,
  locale: Locale,
): CuratedHubContent {
  const isEn = locale === 'en';
  const { count, countryCount, providerCount, lowestUsdMonthly } = stats;

  if (type === 'vps') {
    const priceClauseEn = lowestUsdMonthly ? `, from ${lowestUsdMonthly}` : '';
    const priceClauseZh = lowestUsdMonthly
      ? `，美元套餐 ${lowestUsdMonthly}起`
      : '';

    return isEn
      ? {
          seoTitle: `VPS Benchmarks (${count} Tested): CPU, %st, 4K IOPS & China Return Routes · LowEndAFF`,
          description: `Global Linux VPS benchmarks (${count} plans, ${countryCount} countries): sysbench CPU, %st steal, fio 4K IOPS, RIR Native/Residential IP & China return routes.`,
          lead: `Global cross-provider Linux VPS benchmark index covering ${count} delivered KVM, Xen, and container instances across ${countryCount} countries and ${providerCount} providers${priceClauseEn}—comparing sysbench CPU, host steal (%st), fio 4K random IOPS, RIR IP provenance, and Mainland China tri-carrier return routes.`,
          guide: {
            heading: 'How to Read & Shortlist Global VPS Benchmarks',
            intro:
              'Every row below is generated from a delivered virtual machine tested with lowendaff-bench. Compare these three dimensions together before picking a plan:',
            tiers: [
              {
                label: 'CPU & Host Steal (%st)',
                badge: 'sysbench + vmstat',
                detail:
                  'Single- and multi-core sysbench scores show raw guest compute, while %st (avg/max) exposes hypervisor neighbor contention. Sustained %st below 0.2% indicates clean CPU scheduling; spikes above 2%–5% cause latency jitter.',
              },
              {
                label: 'Storage Tier (fio 4K IOPS)',
                badge: 'Direct Disk I/O',
                detail:
                  'Entry plans throttled below 2k 4K IOPS suit lightweight proxy or static tasks, 10k–35k IOPS fits everyday Docker and web stacks, and 50k+ IOPS local NVMe handles database-heavy workloads without iowait stalls.',
              },
              {
                label: 'RIR IP Tier & China Return Routes',
                badge: 'Provenance + Traceroute',
                detail:
                  'We separate manual-verified Residential IP, RIR-matched Native IP, and Broadcast IP, and record server-controlled Mainland China return routes—distinguishing 59.43 CN2 GIA / AS9929 / CMIN2 commercial premium paths from ordinary 163 / AS4837 / CMI direct or international transit.',
              },
            ],
          },
          faqs: [
            {
              question: 'How are all VPS plans benchmarked consistently?',
              answer:
                'Every review runs lowendaff-bench on a real delivered instance, capturing sysbench CPU scores, vmstat %st steal telemetry, fio 4K–1M disk I/O, RIR WHOIS/RDAP IP provenance, streaming unlock checks, multi-region throughput, and NextTrace Mainland China return traceroutes.',
            },
            {
              question:
                'Why check host CPU steal (%st) alongside sysbench scores?',
              answer:
                'Short CPU bursts can look fast even on oversold nodes. Host steal (%st) measures time the guest vCPU waits for the physical hypervisor; checking sysbench alongside %st separates genuinely isolated EPYC/Ryzen hosts from crowded budget nodes.',
            },
            {
              question:
                'Should I prioritize RIR Native IP or China premium return routes?',
              answer:
                'Prioritize RIR Native IP (or verified Residential IP) when region-locked streaming, local GeoIP consistency, or clean risk scores matter most. Prioritize CN2 GIA, AS9929, CMIN2, or leased-line exits when low evening packet loss to Mainland China broadband is your primary requirement.',
            },
          ],
        }
      : {
          seoTitle: `VPS 测评与全球实测横评总表（${count} 款算力 / 4K IOPS / 三网回程） · LowEndAFF`,
          description: `全球 Linux VPS 实测横评总表（${count} 款机型，覆盖 ${countryCount} 个国家/地区与 ${providerCount} 家商家）：横向对比 sysbench 算力、%st 抢占、4K IOPS、原生/家宽 IP 与大陆三网回程。`,
          lead: `横向汇总全球 ${countryCount} 个国家或地区、${providerCount} 家服务商共 ${count} 款真实交付 KVM / 容器云主机实测数据${priceClauseZh}，统一对比 sysbench 算力、宿主机 %st 抢占、fio 4K 随机 IOPS、RIR 原生/家宽 IP 归属与全国三网回程路由。`,
          guide: {
            heading: '全球 VPS 实测指标判读与选型导读',
            intro:
              '下方总表全部由真实开通实例运行 lowendaff-bench 采集生成，选型时建议将以下三项实测指标联动核对：',
            tiers: [
              {
                label: '处理器算力与 %st 抢占',
                badge: 'sysbench + vmstat',
                detail:
                  '不能只看处理器型号或短时跑分，必须结合压测期间的宿主机 %st（均值/峰值）判断超售程度；%st 稳定在 0.2% 以内代表调度干净，若频繁高于 2%–5% 则高峰期易出现响应抖动。',
              },
              {
                label: '磁盘 4K 随机读写分级',
                badge: 'fio 4K IOPS',
                detail:
                  '限速在 2k IOPS 以内的入门盘仅适合轻量转发或静态站点；1 万至 3.5 万 IOPS 可稳妥承载常规 Docker 与中小型建站；高并发数据库建议优先挑选 5 万 IOPS 以上的本地 NVMe 机型。',
              },
              {
                label: '三级 IP 属性与三网回程',
                badge: 'RIR 归属 + 回程路由',
                detail:
                  '严格区分人工核验家宽 IP、RIR 注册地一致的机房原生 IP 与跨境广播 IP；同时按机房可控的回程路由区分 59.43 CN2 GIA / AS9929 / CMIN2 商业精品回程、普通 163/4837/CMI 直连与纯国际绕行线路。',
              },
            ],
          },
          faqs: [
            {
              question: '总表中的所有 VPS 机型按什么统一口径测试？',
              answer:
                '全部机型均在真实交付实例上运行开源基准套件 lowendaff-bench，采集 sysbench 单核/多核跑分、vmstat %st 抢占曲线、fio 4K–1M 磁盘读写、RIR 顶层 IP 注册归属、流媒体解锁、多节点测速及 NextTrace 大陆三网回程路由。',
            },
            {
              question: '为什么看 CPU 跑分必须同时核对宿主机 %st 抢占率？',
              answer:
                '单次短时跑分容易掩盖邻居争抢问题。%st 反映虚拟机等待物理宿主机分配算力的时间占比，将 sysbench 与 %st 结合才能分辨高频处理器是否真正给足了稳定算力配额。',
            },
            {
              question: '机房原生 IP 与大陆三网精品回程应该如何取舍？',
              answer:
                '低价位机型极少同时兼顾原生洁净 IP 与三网商业精品回程。以流媒体直出解锁、风控纯净度为主的业务优先看原生 IP 或家宽 IP 专题；以国内家庭宽带晚高峰直连低丢包为主的业务优先看 CN2 GIA / 9929 / CMIN2 精品网或跨境专线专题。',
            },
          ],
        };
  }

  // dedicated
  return isEn
    ? {
        seoTitle: `Dedicated Server Benchmarks (${count} Bare-Metal Tested): SMART, CPU & Routes · LowEndAFF`,
        description: `Bare-metal dedicated server benchmarks (${count} tested): SMBIOS memory slots, SMART drive hours, sysbench CPU, fio 4K IOPS, RIR IP & China return routes.`,
        lead: `Independent bare-metal dedicated server benchmark archive (${count} physical machines across ${countryCount} ${countryCount === 1 ? 'region' : 'regions'} and ${providerCount} ${providerCount === 1 ? 'provider' : 'providers'}), auditing SMBIOS hardware buses, SMART drive wear, sustained NIC throughput, RIR IP provenance, and Mainland China return routing.`,
        guide: {
          heading: 'Bare-Metal Dedicated Server Verification Checklist',
          intro:
            'Unlike virtualized cloud instances, dedicated servers require hardware-bus verification upon delivery before deploying production workloads:',
          tiers: [
            {
              label: 'SMBIOS & Physical Bus Audit',
              badge: 'No Hypervisor',
              detail:
                'Verify bare-metal execution (systemd-detect-virt: none), populated DIMM channels, ECC frequency, and socket topology—spanning dual-socket Xeon rack servers to low-power ARM64 single-board dedicated nodes.',
            },
            {
              label: 'SMART Drive Hours & Wear',
              badge: 'NVMe / SATA Health',
              detail:
                'Inspect SMART power-on hours, NVMe percentage used, unsafe shutdowns, and zero media errors alongside fio 4K random IOPS to catch heavily worn datacenter pulls early.',
            },
            {
              label: 'Sustained Port & Return Routing',
              badge: 'NIC + Carrier Path',
              detail:
                'Check whether advertised bandwidth is dedicated unmetered or asymmetric uplink, verify outbound SMTP Port 25 policy, and inspect Mainland China return paths across Telecom, Unicom, and Mobile.',
            },
          ],
        },
        faqs: [
          {
            question:
              'How does dedicated server verification differ from VPS benchmarking?',
            answer:
              'In addition to CPU, fio storage, IP quality, and network routing tests, dedicated server reviews audit physical SMBIOS motherboard/memory slot records and SMART disk health telemetry (power-on hours and wear level) with zero virtualization layer.',
          },
          {
            question:
              'What SMART drive metrics matter most on newly delivered dedicated servers?',
            answer:
              'Check power-on hours (POH), NVMe percentage used or SSD wear-leveling count, media/data integrity errors, and reallocated sector counts. Enterprise drives with high hours can still perform reliably if wear percentage and error counters remain at zero.',
          },
          {
            question:
              'What bare-metal server types are covered in this archive?',
            answer:
              'This archive covers both budget dedicated hardware (such as Hong Kong unmetered ARM64 single-board dedicated servers) and multi-socket enterprise x86 bare-metal instances (such as domestic China Telecom dual Xeon rack servers).',
          },
        ],
      }
    : {
        seoTitle: `独立服务器测评与物理裸机实测对比（${count} 台 SMBIOS/SMART 验机与三网回程） · LowEndAFF`,
        description: `独立服务器物理裸机实测总表（已测 ${count} 台，覆盖 ${countryCount} 个地区与 ${providerCount} 家商家）：逐台核验 SMBIOS 内存通道、SMART 硬盘通电健康、4K IOPS 与三网回程。`,
        lead: `横向汇总 ${countryCount} 个国家或地区、${providerCount} 家服务商共 ${count} 台真实上架物理裸机实测数据，逐台核验 SMBIOS 主板与内存插槽、SMART 硬盘通电时长与磨损度、持续带宽吞吐、IP 归属及全国三网回程。`,
        guide: {
          heading: '独立服务器物理裸机验机与选型要点',
          intro:
            '物理独服不同于云主机，交付上架后需直接穿透到底层硬件总线核验真实配件状态与网络口规格：',
          tiers: [
            {
              label: 'SMBIOS 主板与内存通道',
              badge: '零虚拟化层',
              detail:
                '核验无虚拟化特征（systemd-detect-virt: none）、实际插满的内存条数、ECC 频率与处理器步进，涵盖国内电信双路至强机架独服与香港轻量 ARM64 单板物理独服。',
            },
            {
              label: 'SMART 硬盘通电与损耗',
              badge: '盘体寿命审计',
              detail:
                '读取硬盘累计通电时间（POH）、企业级 NVMe 已用寿命百分比与媒体错误计数，并配合 fio 4K 随机读写实测排查清零盘或高损耗退役盘。',
            },
            {
              label: '不限流量带宽与上行对称性',
              badge: '端口吞吐 + 回程',
              detail:
                '区分海外机房对称不限流量共享/独享口（如香港 500Mbps 不限量）与国内机房上下行非对称带宽（如 500M 下行 / 50M 上行），并核实 25 端口策略与三网回程走向。',
            },
          ],
        },
        faqs: [
          {
            question: '独立服务器实测与常规 VPS 测评在检验项上有什么区别？',
            answer:
              '除常规的算力、fio 磁盘、IP 质量与三网回程测试外，物理独服实测额外通过底层硬件接口采集 SMBIOS 主板/内存插槽明细与 SMART 磁盘健康度（通电小时数、磨损百分比与坏道错误计数），且不存在宿主机 %st 邻居抢占。',
          },
          {
            question: '新上架的租赁独服重点核对哪些 SMART 硬盘指标？',
            answer:
              '重点核对累计通电时长、NVMe 已用寿命百分比（Percentage Used）、重映射扇区数与媒体完整性错误计数。企业级固态盘即便有一定通电时长，只要健康磨损度极低且错误计数为零，读写寿命依然充裕。',
          },
          {
            question: '当前独立服务器汇总覆盖了哪些机房与硬件形态？',
            answer:
              '目前涵盖香港机房高性价比 ARM64 单板物理独服（500Mbps 不限流量、移动回程友好）以及国内电信机房双路 Xeon Platinum 企业级高配裸机（低延迟三网覆盖，适合国内合规建站与重度计算）。',
          },
        ],
      };
}

export function buildCuratedCountryHubContent(
  countryCode: string,
  stats: HubContentStats,
  locale: Locale,
): CuratedHubContent | undefined {
  const code = countryCode.trim().toUpperCase();
  const isEn = locale === 'en';
  const {
    count,
    providerCount,
    cities,
    lowestUsdMonthly,
    hasMixedReviewTypes = false,
  } = stats;
  const priceEn = lowestUsdMonthly ? `, from ${lowestUsdMonthly}` : '';
  const priceZh = lowestUsdMonthly ? `，${lowestUsdMonthly}起` : '';
  const cityTextEn = cities.join(' & ');
  const cityTextZh = cities.join('、');
  const kindEn = hasMixedReviewTypes ? 'VPS & Server' : 'VPS';
  const kindZh = hasMixedReviewTypes ? 'VPS 与服务器' : 'VPS';

  switch (code) {
    case 'HK':
      return isEn
        ? {
            seoTitle: `Hong Kong VPS & Server Benchmarks (${count} Tested: CMIN2/CN2, NTT & Unlocks) · LowEndAFF`,
            description: `Hong Kong VPS & server benchmarks (${count} tested${priceEn}): compare CN2 GIA/9929/CMIN2 vs 10G NTT/international BGP, HK Native IP & Netflix unlocks.`,
            lead: `Side-by-side comparison of ${count} hands-on Hong Kong VPS and dedicated server benchmarks across ${providerCount} providers${priceEn}—separating commercial China-optimized routes (CN2 GIA / AS9929 / CMIN2), multi-gigabit international BGP/NTT plans, and APNIC Hong Kong Native IP nodes.`,
            guide: {
              heading: 'Hong Kong Network Tiers & Buying Guide',
              intro:
                'Hong Kong servers span a 10x price gap depending on Mainland China return transit. Match your workload to the right routing tier:',
              tiers: [
                {
                  label: 'China Premium & Hybrid Direct',
                  badge: 'CN2 GIA / 9929 / CMIN2 / CMI',
                  detail:
                    'Plans like GoMami HKG.Turin deliver commercial premium return routes across all three carriers (10–45ms). Budget hybrid plans (Wormnet HK Hybrid, Zouter HK BGP, NNC HK STD) use CMIN2, CMI, or CUG->4837 direct paths—fast for China Mobile/Unicom, though cross-carrier paths can see evening packet loss.',
                },
                {
                  label: '1G–10G International BGP & NTT',
                  badge: 'Budget High-Port',
                  detail:
                    'Entry plans from $2.49–$4/mo (NNC HK LITE 10G, Wormnet HK NTT, MEJIRO 4G VPS & 500M ARM dedicated) route IPv4 internationally without Mainland China optimization—suited for APAC traffic, relay egress, or China Mobile IPv6 CMI users.',
                },
                {
                  label: 'APNIC Hong Kong Native IP',
                  badge: 'HK Streaming & Port 25',
                  detail:
                    'Providers with local RIR allocations (NetFront Tai Po AS4658, Nimbus HKG1) unlock HK Netflix, myTV SUPER, and Viu natively with Port 25 open, avoiding YouTube CN geo-drift common on some broadcast subnets.',
                },
              ],
            },
            faqs: [
              {
                question:
                  'Why do $2–$4/mo Hong Kong VPS plans often have high latency to Mainland China Telecom?',
                answer:
                  'Mainland-optimized transit in Hong Kong (CN2 GIA, CUII AS9929, CMIN2) costs far more per Mbps than international NTT, Cogent, or Lumen bandwidth. Budget HK plans route IPv4 internationally (often detouring via Japan, Singapore, or the US for Telecom), though some still peer directly with China Mobile CMI over IPv6.',
              },
              {
                question:
                  'Do Hong Kong Broadcast IPs unlock local HK streaming services?',
                answer:
                  'Clean GeoIP-updated Broadcast IPs can unlock HK Netflix and Disney+, while strict local platforms (myTV SUPER, Now E, Viu) and accurate YouTube HK region detection are more reliable on APNIC Hong Kong Native IPv4/IPv6.',
              },
              {
                question:
                  'When should I choose a Guangzhou–Hong Kong IEPL leased line over a public HK VPS?',
                answer:
                  'Choose a public China-optimized HK VPS when you need a public inbound IPv4 and flexible global access. Choose a Guangzhou–Hong Kong IEPL leased-line VPS (/en/leased-line-vps/) when you require sub-5ms cross-border internal latency immune to public gateway congestion.',
              },
            ],
          }
        : {
            seoTitle: `香港 VPS 与服务器测评汇总（${count} 款实测：三网直连 / 国际大带宽 / 港区解锁） · LowEndAFF`,
            description: `香港 VPS 与独立服务器实测对比（${count} 款${priceZh}）：涵盖 CN2 GIA/9929/CMIN2 精品回程、移动 CMI 直连、万兆国际口与大埔原生 IP，横评 IOPS 与港区流媒体解锁。`,
            lead: `横向汇总香港机房 ${providerCount} 家服务商共 ${count} 篇 VPS 与物理独服实测记录${priceZh}，按三网精品/混合直连、大带宽国际 BGP/NTT 落地与 APNIC 香港原生 IP 三类梯队对比算力、4K IOPS 与回程路由。`,
            guide: {
              heading: '香港机房线路分级与选型导读',
              intro:
                '香港服务器的价格差异主要取决于大陆方向的回程带宽成本，选型前建议先按用途锁定对应线路档位：',
              tiers: [
                {
                  label: '三网精品与混合直连档',
                  badge: 'CN2 GIA / 9929 / CMIN2 / CMI',
                  detail:
                    '如 GoMami HKG.Turin 提供可切 CN2 GIA/163PP 及 9929/CMIN2 商业精品回程；Wormnet HK Hybrid、Zouter HK BGP 与 NNC HK STD 等则采用移动 CMIN2/CMI 或联通 CUG 转 4837 直连，需留意跨网借道在晚高峰的丢包差异。',
                },
                {
                  label: '大带宽国际线与 NTT 落地档',
                  badge: '万兆突发 / 不限流量',
                  detail:
                    '如 NNC HK LITE（万兆口）、MEJIRO（4G 口 VPS 与 500M 不限量 ARM 独服）及 Wormnet HK NTT（$2.49–$4/月起），IPv4 走纯国际路由不对大陆做直连承诺，适合亚太建站、专线落地或移动 IPv6 CMI 用户。',
                },
                {
                  label: 'APNIC 香港原生 IP 档',
                  badge: '港区流媒体 + 25 端口',
                  detail:
                    '如 NetFront 大埔（AS4658）与筋斗雲 HKG1 持有 APNIC 香港原籍 IPv4，25 端口连通并稳定直解港区 Netflix、myTV SUPER 与 Viu，规避部分广播段出现的 YouTube「送中」定位漂移。',
                },
              ],
            },
            faqs: [
              {
                question:
                  '为什么月付 $2–$4 的低价香港 VPS 电信直连延迟往往偏高？',
                answer:
                  '香港机房的对华商业优化带宽（CN2 GIA、联通 9929、移动 CMIN2）单价远高于 NTT、Cogent、Lumen 等国际带宽。低价大带宽港机在 IPv4 上普遍走国际路由（电信易绕日本或欧美），仅部分机型在移动方向或 IPv6 上保留香港 CMI 直连。',
              },
              {
                question:
                  '香港原生 IP 与广播 IP 在解锁港区流媒体时有什么差异？',
                answer:
                  '修正过地理库洁净度的香港广播 IP 通常可解锁港区 Netflix 与 Disney+，但针对 myTV SUPER、ViuTV 等本地电视台服务以及防 YouTube 定位送中，APNIC 香港原生 IPv4/IPv6 的稳定性明显更高。',
              },
              {
                question: '香港公网优化 VPS 与广港 IEPL 专线 VPS 该怎么选？',
                answer:
                  '需要独立公网入站 IP 建站或兼顾全球直连访问时选香港公网优化 VPS；若仅面向国内固定省份或云前置加速、追求晚高峰 2–5ms 恒定内网过境延迟，可对比本站「专线 VPS」专题中的广港 IEPL 机型。',
              },
            ],
          };

    case 'JP':
      return isEn
        ? {
            seoTitle: `Japan ${kindEn} Benchmarks (${count} Tokyo & Osaka Plans: SoftBank, CN2/9929 & Unlocks) · LowEndAFF`,
            description: `Japan VPS benchmarks across Tokyo & Osaka (${count} tested${priceEn}): compare CTGNet/9929/CMIN2, SoftBank BBTEC AS17676, 10G BGP & JP streaming unlocks.`,
            lead: `Side-by-side comparison of ${count} Japan VPS benchmarks in ${cityTextEn || 'Tokyo & Osaka'} across ${providerCount} providers${priceEn}—covering tri-carrier commercial premium return routes, SoftBank (BBTEC AS17676) & CMI direct plans, and 10Gbps Japanese streaming unlock nodes.`,
            guide: {
              heading: 'Tokyo & Osaka Routing Tiers & Buying Guide',
              intro:
                'Japanese VPS performance to Mainland China and local JP streaming platforms splits clearly across three network architectures:',
              tiers: [
                {
                  label: 'Tokyo Tri-Carrier Premium',
                  badge: 'CTGNet + AS9929 + CMIN2',
                  detail:
                    'GoMami Tokyo JPN.Pulse delivers commercial premium return paths across Telecom, Unicom, and Mobile (30–52ms to Shanghai/Beijing) paired with EPYC 3D V-Cache compute.',
                },
                {
                  label: 'SoftBank BBTEC & CMI Direct',
                  badge: 'AS17676 / CMI Return',
                  detail:
                    'Mid-range plans ($2.99–$8.60/mo) such as NNC TYO BBTEC, NNC TYO PRO, and Evoxt Osaka Premium peer directly via SoftBank (AS17676) for China Unicom and CMI for China Mobile, offering strong throughput for CU/CM broadband users.',
                },
                {
                  label: '10G International BGP & Clean Dual-ISP',
                  badge: 'JP Unlocks & 0-Risk IP',
                  detail:
                    'NNC TYO LITE/STD provide ~9Gbps local 10G ports unlocking JP Netflix, U-NEXT, TVer, and NHK+, while YINNET Tokyo Dual-ISP and Zouter Tokyo target 0/100 fraud-score clean Japanese IPv4 footprints.',
                },
              ],
            },
            faqs: [
              {
                question:
                  'Is Tokyo or Osaka better for Mainland China connectivity?',
                answer:
                  'Physical submarine cable distance is nearly identical; the upstream return carrier matters far more than city choice. Osaka CMI-direct (Evoxt Premium) beats unoptimized Tokyo international BGP to Mainland Mobile, while Tokyo SoftBank/CTGNet/9929 plans lead for Unicom and Telecom.',
              },
              {
                question:
                  'How does Japan SoftBank (BBTEC AS17676) perform across China Telecom, Unicom, and Mobile?',
                answer:
                  'In our evening return-route benchmarks, SoftBank (AS17676) performs best into China Unicom AS4837 and China Mobile, whereas China Telecom 163 cross-border interconnects are more prone to peak-hour queuing than dedicated CTGNet/CN2 GIA.',
              },
              {
                question:
                  'Which Japanese streaming platforms require strict local IP reputation?',
                answer:
                  'Netflix and Disney+ JP work on many clean GeoIP-aligned broadcast subnets, whereas U-NEXT, TVer, NHK+, Abema, and Japanese game/payment portals check Japanese ISP/ASN reputation much more strictly—check the per-node unlock matrix before buying.',
              },
            ],
          }
        : {
            seoTitle: `日本 ${kindZh}测评汇总（${count} 款东京与大阪实测：三网精品 / 软银直连 / 日区解锁） · LowEndAFF`,
            description: `日本${cityTextZh || '东京与大阪'} VPS 实测对比（${count} 款${priceZh}）：涵盖 CTGNet/9929/CMIN2 三网精品、东京软银 BBTEC 直连、移动 CMI 直连与双 ISP 洁净 IP，横评 IOPS 与日区解锁。`,
            lead: `横向汇总日本（${cityTextZh || '东京 / 大阪'}）${providerCount} 家服务商共 ${count} 款 VPS 实测记录${priceZh}，覆盖三网商业精品回程、东京软银（AS17676）/ 移动 CMI 直连及万兆日区全解锁落地机型。`,
            guide: {
              heading: '日本（东京 / 大阪）线路梯度与选型导读',
              intro:
                '日本机房对大陆三网的晚高峰表现高度分化，建议按本地宽带运营商与解锁需求对号入座：',
              tiers: [
                {
                  label: '东京三网商业精品回程档',
                  badge: 'CTGNet + 9929 + CMIN2',
                  detail:
                    '如 GoMami 东京 JPN.Pulse，三网分别走 CTGNet、联通 AS9929 与移动 CMIN2 回国（沪京延迟 30–52ms），兼顾晚高峰抗丢包与高频算力。',
                },
                {
                  label: '软银 BBTEC 与移动 CMI 直连档',
                  badge: '联通/移动高性价比',
                  detail:
                    '如 NNC 东京 TYO BBTEC / TYO PRO（$8–$8.6/月）与 Evoxt 大阪 Premium（$2.99/月起），联通回程借东京软银 AS17676 直连、移动走 CMI 直连吞吐充裕，电信则走普通 163 或国际线。',
                },
                {
                  label: '万兆国际口与双 ISP 纯净 IP 档',
                  badge: '日区全解锁 / 零风险 IP',
                  detail:
                    '如 NNC TYO LITE/STD（本地近 9Gbps 万兆突发，直解 Netflix/U-NEXT/TVer/NHK+）以及 YINNET 东京双 ISP、Zouter 东京 BGP，适合作为专线后置落地或对欺诈分要求严格的日区业务。',
                },
              ],
            },
            faqs: [
              {
                question: '买日本 VPS 选东京机房还是大阪机房更好？',
                answer:
                  '两地到华东海缆物理延迟仅相差数毫秒，决定实际体验的是上游回程路由而非城市本身。走移动 CMI 直连的大阪机型（如 Evoxt Premium）对国内移动体验远好于普通东京国际线；追求软银直连或三网精品回程则集中在东京机房。',
              },
              {
                question: '日本软银（BBTEC AS17676）回程适合国内哪家宽带？',
                answer:
                  '从实测回程路由与晚高峰测速来看，东京软银对国内联通（直连 AS4837）以及移动双栈最为友好；国内电信普通 163 经软银国际口在晚高峰更容易受国际出口排队影响，电信重度直连用户更建议选 CTGNet/CN2 GIA 精品线。',
              },
              {
                question:
                  '解锁 U-NEXT、TVer、NHK+ 等日本本土流媒体需要注意什么？',
                answer:
                  '日区 Netflix 与 Disney+ 对修正过定位的干净广播段较宽容，但 U-NEXT、TVer、NHK+ 与部分日服游戏/支付风控会校验本土自治域与欺诈分，购买前可直接对照本页总表与单篇解锁章节核实。',
              },
            ],
          };

    case 'US':
      return isEn
        ? {
            seoTitle: `USA VPS Benchmarks (${count} US Plans: Los Angeles CN2 GIA/4837, Native IP & 10G) · LowEndAFF`,
            description: `United States VPS benchmarks (${count} US nodes in LA, Denver, Michigan & Ohio${priceEn}): compare LA 59.43 CN2 GIA & AS4837, ARIN Native IP & 4K IOPS.`,
            lead: `Regional comparison of ${count} United States VPS benchmarks across ${cities.length} US cities (${cities.join(', ')}) and ${providerCount} providers${priceEn}—contrasting Los Angeles China-optimized trans-Pacific nodes against high-IOPS Central & East US ARIN Native IP servers.`,
            guide: {
              heading: 'United States Regional & Routing Buying Guide',
              intro:
                'This hub covers servers physically hosted in the United States. US plans split between West Coast trans-Pacific gateways and Central/East US domestic compute:',
              tiers: [
                {
                  label: 'Los Angeles China-Optimized',
                  badge: '59.43 CN2 GIA / AS4837',
                  detail:
                    'DMIT LAX.AS3.Pro routes all three Mainland China carriers back via 59.43.* CN2 GIA (~130–165ms) with ARIN US Native IP, while NNC LAX PRO aggregates all three carriers onto direct China Unicom AS4837 return transit at $9/mo.',
                },
                {
                  label: 'LA International 10G & Dual-ISP IP',
                  badge: 'ARIN Native & Clean Risk',
                  detail:
                    'DMIT LAX.AS3.T1 ($36.90/yr, 4G port) and NNC LAX LITE ($3/mo, 9.26Gbps burst) target global bandwidth value, while YINNET LA Dual-ISP ($6/mo) provides 0/100 fraud-score clean residential-aligned US GeoIP.',
                },
                {
                  label: 'Central & East US High-IOPS & BGP',
                  badge: '48k–60k+ 4K IOPS · Port 25',
                  detail:
                    'Denver (CometVPS $12.99/yr), Michigan (RackGenius Grand Rapids & Detroit, optional $25 BGP Session), and Ohio (Microtronix unmetered) deliver high NVMe IOPS per dollar, ARIN Native IPv4/IPv6, and open SMTP Port 25 for North American workloads.',
                },
              ],
            },
            faqs: [
              {
                question:
                  'What is the difference between Los Angeles CN2 GIA (LAX.Pro), AS4837, and standard Tier-1 US routes?',
                answer:
                  'In our Los Angeles benchmarks, 59.43 CN2 GIA (DMIT LAX.AS3.Pro) maintains near-zero evening packet loss across Telecom, Unicom, and Mobile. Unified AS4837 return (NNC LAX PRO) offers high-bandwidth direct value at $9/mo, while Tier-1 international plans (LAX.AS3.T1 / LAX LITE) prioritize multi-gigabit North American/global throughput.',
              },
              {
                question:
                  'Why choose Central or East US (Denver, Michigan, Ohio) over Los Angeles?',
                answer:
                  'Away from pricey West Coast trans-Pacific peering, inland US datacenters offer lower overselling (%st 0.003%–0.01%), 48k–60k+ 4K NVMe IOPS at $1–$4/mo, clean ARIN Native IPs, open outbound Port 25, and low-cost BGP Sessions for North American and European audiences.',
              },
              {
                question:
                  'Does this page list all global VPS benchmarks or only United States servers?',
                answer:
                  'This regional hub only lists servers hosted in United States datacenters. For global cross-country rankings across Asia, Europe, and the Americas, visit the global All VPS Benchmarks (/en/vps/) or Dedicated Server Benchmarks (/en/dedicated/) archives.',
              },
            ],
          }
        : {
            seoTitle: `美国 VPS 测评汇总（${count} 款洛杉矶与中东部实测：CN2 GIA / 4837 / 双 ISP 原生 IP） · LowEndAFF`,
            description: `美国本土 VPS 实测对比（${count} 款洛杉矶、丹佛、密歇根与俄亥俄机型${priceZh}）：涵盖洛杉矶 59.43 CN2 GIA、三网 4837 直连、双 ISP 零风险美国原生 IP 与高 IOPS 建站机。`,
            lead: `横向汇总美国本土 ${cities.length} 座城市（${cityTextZh}）、${providerCount} 家服务商共 ${count} 款美国 VPS 实测记录${priceZh}，按美西跨太平洋对华优化、双 ISP 纯净原生 IP 与中东部高 IOPS 建站三类场景分区对比。`,
            guide: {
              heading: '美国机房（美西洛杉矶 vs 中东部）选型导读',
              intro:
                '本专题仅收录物理位于美国境内的实测节点，美国机型在网络定位于硬件性价比上分为三条清晰路线：',
              tiers: [
                {
                  label: '美西洛杉矶对华优化回程档',
                  badge: '59.43 CN2 GIA / 三网 4837',
                  detail:
                    '如 DMIT LAX.AS3.Pro（IPv4 三网回程统一走 59.43 CN2 GIA 精品网 + ARIN 美国原生双栈 IP）与 NNC LAX PRO（$9/月，三网回程统一借道联通 AS4837 直连回国），适合国内直接连入。',
                },
                {
                  label: '美西国际大端口与双 ISP 纯净 IP',
                  badge: '万兆突发 / 0 分风控',
                  detail:
                    '如 DMIT LAX.AS3.T1（$36.90/年 4G 口）、NNC LAX LITE（$3/月万兆突发 9.26Gbps）主打国际带宽性价比；YINNET 洛杉矶双 ISP（$6/月）则主打五源定位一致与 0/100 零欺诈分纯净美国 IP。',
                },
                {
                  label: '美国中东部高 IOPS 建站与 BGP 档',
                  badge: '4.8 万–6 万+ IOPS · 通 25 端口',
                  detail:
                    '如丹佛 CometVPS（$12.99/年超 6 万 IOPS）、密歇根底特律与大急流城 RackGenius（支持 $25 一次性 BGP Session）及俄亥俄不限流量款，宿主机 %st 极低且开放 25 端口，适合北美建站、自建邮局与 BGP 玩家。',
                },
              ],
            },
            faqs: [
              {
                question:
                  '洛杉矶 CN2 GIA、三网 AS4837 与普通国际线（T1 / LITE）怎么选？',
                answer:
                  '国内三网晚高峰直接访问（尤其电信宽带）优先选三网 59.43 CN2 GIA 回程的 DMIT LAX.AS3.Pro；追求 $9/月价位直连大吞吐可选三网统一走联通 4837 回程的 NNC LAX PRO；面向海外访客、CDN 回源或配合前置中转则选国际大带宽款性价比更高。',
              },
              {
                question:
                  '美国中东部（丹佛、密歇根、俄亥俄）机房相比洛杉矶有什么优势？',
                answer:
                  '避开美西昂贵的跨太平洋优化带宽后，美国中东部机房在 $1–$4/月价位即可给到 4.8 万至 6 万+ 的本地 NVMe 4K IOPS、低至 0.003%–0.01% 的 %st 抢占、ARIN 双栈美国原生 IP 以及默认开放的 25 邮局端口，北美与欧洲方向延迟也更均衡。',
              },
              {
                question:
                  '本页只包含美国节点吗？如果想看全站所有国家对比去哪里？',
                answer:
                  '本页仅汇总美国境内机房的实测机型；如需跨国家横向对比全球云主机或物理裸机，请直接访问全站「VPS 实测汇总（/vps/）」或「独立服务器实测汇总（/dedicated/）」。',
              },
            ],
          };

    case 'SG':
      return isEn
        ? {
            seoTitle: `Singapore VPS Benchmarks (${count} Tested: Direct CMI/4837, GZ-SG IPLC & Unlocks) · LowEndAFF`,
            description: `Singapore VPS benchmarks (${count} tested${priceEn}): compare CTGNet/CMIN2 return, GZ-SG IPLC leased line, CMI/4837 direct & SG Netflix/Max unlocks.`,
            lead: `Side-by-side comparison of ${count} Singapore VPS benchmarks across ${providerCount} providers${priceEn}—covering commercial CTGNet/CMIN2 return routes, Guangzhou–Singapore IPLC private leased lines, and budget multi-gigabit Southeast Asia BGP nodes.`,
            guide: {
              heading: 'Singapore Routing Tiers & Buying Guide',
              intro:
                'Unoptimized Singapore servers frequently detour to the US or Europe on Mainland China return paths. Verify which of these three tiers matches your network path:',
              tiers: [
                {
                  label: 'Commercial Premium Return',
                  badge: 'CTGNet + CMIN2 + CUG->4837',
                  detail:
                    'GoMami SIN.Pulse pairs EPYC compute (56k 4K IOPS) with CTGNet & CMIN2 premium return routes for Telecom/Mobile and CUG->AS4837 direct transit for Unicom, avoiding trans-Pacific detours.',
                },
                {
                  label: 'Guangzhou–Singapore IPLC',
                  badge: '33.2ms Leased Line',
                  detail:
                    'Mkcloud GZ-SG IPLC enters via Alibaba Cloud Guangzhou BGP (province or /32 IP whitelist via API) and exits in Singapore with 33.2ms evening internal latency—bypassing public submarine gateway congestion.',
                },
                {
                  label: 'Budget Multi-Gigabit & CM/CU Direct',
                  badge: '$4–$5.45/mo · 2G–10G Port',
                  detail:
                    'Nexroute Singapore Lite ($5/mo + 9% GST, 63k–76k 4K IOPS, IPv4 China Mobile CMIN2 return >900Mbps in Guangzhou) and NNC SG LITE ($4/mo, 10G burst >4Gbps, Unicom AS4837 direct, SG Netflix/Disney+/Max unlock) offer high Southeast Asia value.',
                },
              ],
            },
            faqs: [
              {
                question:
                  'Why do many budget Singapore VPS plans show 200ms+ latency to China Telecom?',
                answer:
                  'Without paid CTGNet/CN2 peering, Singapore international BGP often returns to China Telecom via NTT Japan or US/European Tier-1 peers. However, China Mobile (via Singapore CMI) and China Unicom (via AS4837 on select providers like NNC SG LITE) can still achieve direct ~45–85ms paths.',
              },
              {
                question:
                  'When is a Guangzhou–Singapore IPLC leased line worth the higher monthly price?',
                answer:
                  'When running latency-critical Southeast Asia trading, game acceleration, or enterprise relays that cannot tolerate submarine cable maintenance or public gateway jitter, GZ-SG IPLC locks cross-border latency around ~33ms regardless of evening congestion.',
              },
              {
                question:
                  'Do tested Singapore VPS plans unlock SG Netflix, Disney+, and HBO Max?',
                answer:
                  'Yes—clean GeoIP-matched Singapore subnets on GoMami SIN.Pulse and NNC SG LITE unlock Singapore Netflix, Disney+, and Max, while Mkcloud GZ-SG IPLC exits unlock Prime Video and Max; check each row for exact per-platform status.',
              },
            ],
          }
        : {
            seoTitle: `新加坡 VPS 测评汇总（${count} 款实测：三网精品 / 移动联通直连 / 广新 IPLC 专线） · LowEndAFF`,
            description: `新加坡 VPS 实测对比（${count} 款${priceZh}）：横向对比 CTGNet/CMIN2 精品回程、广新 IPLC 跨境专线（端内 33.2ms）、移动/联通直连高性价比款与新加坡流媒体解锁。`,
            lead: `横向汇总新加坡机房 ${providerCount} 家服务商共 ${count} 款 VPS 实测记录${priceZh}，覆盖三网商业优化回程、广新 IPLC 跨境内网专线及 $4–$5 档移动/联通直连高性价比大带宽机型。`,
            guide: {
              heading: '新加坡机房线路分级与选型导读',
              intro:
                '普通新加坡国际线对国内电信极易绕美或绕欧（延迟飙至 200ms+），选型时需按接入方式区分三个梯队：',
              tiers: [
                {
                  label: '三网商业优化回程档',
                  badge: 'CTGNet + CMIN2 + 4837',
                  detail:
                    '如 GoMami SIN.Pulse，电信与移动回程分别走 CTGNet 与 CMIN2 商业精品网、联通经 CUG 转 AS4837 直连，避开跨洋绕路并兼顾 5.6 万 4K IOPS 与新加坡流媒体解锁。',
                },
                {
                  label: '广新 IPLC 跨境专线档',
                  badge: '晚高峰端内 33.2ms',
                  detail:
                    '如 Mkcloud 广新 IPLC，阿里云广州 BGP 入口直通新加坡出口（支持省份或 10 条 /32 IP 白名单 API 管理），彻底避开公网国际出口拥塞，适合对东南亚延迟敏感的专线业务。',
                },
                {
                  label: '入门大端口与移动/联通直连档',
                  badge: '$4–$5.45/月 · 2G–10G 口',
                  detail:
                    '如 Nexroute 新加坡 Lite（含税 $5.45/月，4K 达 6.3 万–7.6 万 IOPS，IPv4 移动回程升级 CMIN2、广州晚高峰超 900Mbps）与 NNC SG LITE（$4/月万兆突发超 4Gbps，联通 4837 直连且解锁新区 Netflix/Disney+/Max）。',
                },
              ],
            },
            faqs: [
              {
                question:
                  '为什么很多低价新加坡 VPS 国内移动很快，电信却绕路到 200ms 以上？',
                answer:
                  '新加坡国际机房普遍与香港/新加坡 CMI 有充裕直连互联，部分商家也接了联通 AS4837 直连；但电信若未购买昂贵的 CTGNet / CN2 商业带宽，回程常经 NTT 绕日本甚至绕美欧入境，购买前务必核对本页三网回程列。',
              },
              {
                question:
                  '新加坡公网精品网（SIN.Pulse）与广新 IPLC 专线该如何选择？',
                answer:
                  '需要独立新加坡公网入站 IP 建站或直接对外提供服务时选 SIN.Pulse 等公网精品机；若是国内固定业务点访问东南亚资源、要求晚高峰恒定 33ms 级内网传输且不受海缆公网波动影响，广新 IPLC 专线更稳妥。',
              },
              {
                question: '新加坡商家计费与税率有什么常见细节？',
                answer:
                  '部分新加坡注册商家（如 Nexroute）结账时需按新加坡税法加收 9% GST 消费税，另有部分低价入门款月付含 $1 一次性初装费（季付起免除），总表及各篇购买章节均已按实付口径注明。',
              },
            ],
          };

    case 'TW':
      return isEn
        ? {
            seoTitle: `Taiwan VPS Benchmarks (${count} Taipei & Taichung: Chief AS17408 / TPIX & Native IP) · LowEndAFF`,
            description: `Taiwan VPS benchmarks (${count} Taipei & Taichung nodes): Chief Telecom AS17408 / TPIX peering, APNIC TW Native IP, Bahamut unlock & Mainland China return routes.`,
            lead: `Side-by-side comparison of ${count} Taiwan VPS benchmarks in ${cityTextEn || 'Taipei & Taichung'} across ${providerCount} providers${priceEn}—analyzing Chief Telecom (AS17408) / Taipei IX (TPIX · STUIX) upstream peering, APNIC Taiwan Native IP unlocks (Bahamut Anime Crazy, KKTV, Hami Video), and Mainland China return paths.`,
            guide: {
              heading:
                'Taiwan (Chief AS17408 / Taipei IX) Routing & Native IP Guide',
              intro:
                'Taiwan VPS performance depends heavily on whether upstream peering is optimized only for domestic Taipei exchanges or includes direct cross-strait Mainland return transit:',
              tiers: [
                {
                  label:
                    'Chief Telecom (AS17408) & Taipei IX (TPIX · STUIX) Peering',
                  badge: 'AS17408 · TPIX · STUIX',
                  detail:
                    'Taiwan international BGP centers on Chief Telecom (AS17408) and Taipei internet exchanges (TPIX / STUIX). While Lazco, TCSCloud, and NNC TW LITE all peer via AS17408/TPIX/STUIX, only TCSCloud Taipei Premium delivers direct 44–98ms Mainland China return routes; standard international BGP detours via Hong Kong, Tokyo, or the US.',
                },
                {
                  label: 'APNIC Taiwan Native IP & BGP Session',
                  badge: 'Bahamut / KKTV / Port 25',
                  detail:
                    'Lazco Taipei & Taichung (NT$220/mo, AS131630, optional BGP Session + LIR with Level 1 KYC) and Nimbus Global TWG1 (NT$150/mo, 0/100 fraud risk) provide RIR-registered Taiwan Native IPv4 with Port 25 open and full native unlock for Bahamut Anime Crazy, KKTV, Hami Video, and TW Netflix.',
                },
                {
                  label: 'High-Port International BGP + TW Native IPv6',
                  badge: '$4/mo · 5.2Gbps Burst',
                  detail:
                    'NNC Taipei TW LITE ($4/mo, EPYC 7R13, 0.02% steal) delivers >5.2Gbps local Cloudflare throughput, pairing an AU Broadcast IPv4 with a Taiwan Native IPv6 that unlocks Bahamut, KKTV, and Hami Video over IPv6.',
                },
              ],
            },
            faqs: [
              {
                question:
                  'Does Chief Telecom (AS17408) or TPIX peering guarantee direct Mainland China routes?',
                answer:
                  'No. Chief Telecom (AS17408) and Taipei internet exchanges (TPIX / STUIX) provide fast domestic Taiwan and Asia-Pacific peering, but Mainland China return latency still depends on the provider’s cross-border transit—verify per-carrier return traceroutes in our table before buying.',
              },
              {
                question:
                  'Which Taiwan VPS plans unlock Bahamut Anime Crazy (动画疯), KKTV, and Hami Video?',
                answer:
                  'Lazco (Taipei & Taichung APNIC Native IPv4/IPv6), Nimbus Global TWG1 (APNIC Native IPv4), and TCSCloud Taipei Premium unlock Taiwan Netflix, Bahamut Anime Crazy, KKTV, and Hami Video directly over IPv4, while NNC TW LITE unlocks Bahamut/KKTV/Hami via its Taiwan Native IPv6.',
              },
              {
                question:
                  'Are BGP Sessions and outbound Port 25 available on Taiwan VPS providers?',
                answer:
                  'Yes—Lazco supports customer BGP Sessions and LIR services in both Taipei and Taichung (requiring Level 1 KYC) with Port 25 open, and Nimbus Global TWG1 plus TCSCloud Taipei Premium also tested with outbound Port 25 open.',
              },
            ],
          }
        : {
            seoTitle: `台湾 VPS 测评汇总（${count} 款台北/台中实测：是方 AS17408 / TPIX 交换与原生动画疯解锁） · LowEndAFF`,
            description: `台湾台北与台中 VPS 实测对比（${count} 款）：解析是方电讯 AS17408 与 TPIX·STUIX 交换上游路由、APNIC 台湾原生 IP 直解巴哈姆特动画疯/KKTV/Hami 及大陆三网回程。`,
            lead: `横向汇总台湾（${cityTextZh || '台北 / 台中'}）${providerCount} 家服务商共 ${count} 款 VPS 实测记录${priceZh}，涵盖是方电讯（AS17408）/ TPIX·STUIX 交换生态解析、APNIC 台湾原生 IP（巴哈姆特动画疯 / KKTV / Hami 全解锁）、BGP Session 及三网直连回程对比。`,
            guide: {
              heading:
                '台湾机房（是方 AS17408 / 台北交换中心与原生解锁）选型导读',
              intro:
                '台湾机型普遍依托台北互联网交换生态，但本地交换充裕不等于大陆方向直连，实测机型按上游与 IP 属性分为三类：',
              tiers: [
                {
                  label: '是方电讯 AS17408 / TPIX·STUIX 交换与对华直连分界',
                  badge: 'AS17408 · TPIX · STUIX',
                  detail:
                    '台湾主流国际互联高度集中于「是方电讯 Chief Telecom（AS17408）」及台北交换中心（TPIX / STUIX）。实测 Lazco、TCSCloud 与 NNC TW LITE 均接入该上游生态，但仅 TCSCloud Taipei Premium 具备大陆三网直连回程（44–98ms），其余国际线需配合港日或专线前置中转。',
                },
                {
                  label: 'APNIC 台湾原生 IP 与 BGP Session 档',
                  badge: '动画疯 / Hami / 通 25 端口',
                  detail:
                    'Lazco 台北与台中（NT$220/月含税，AS131630，完成等级 1 KYC 可开 BGP Session 与 LIR）及筋斗雲 TWG1（NT$150/月，0 分零黑名单）均分配 APNIC 台湾原籍 IPv4 并开放 25 端口，直出全解台区 Netflix、巴哈姆特动画疯、KKTV 与 Hami Video。',
                },
                {
                  label: '大带宽国际口与台湾原生 IPv6 性价比档',
                  badge: '$4/月 · 5.2Gbps 突发',
                  detail:
                    'NNC 台北 TW LITE（$4/月起，EPYC 7R13，%st 仅 0.02%）本地 Cloudflare 测速超 5.2Gbps，采用澳籍广播 IPv4 + 台湾原生 IPv6 组合，通过 IPv6 同样可直出通吃动画疯、KKTV 与 Hami 等台区流媒体。',
                },
              ],
            },
            faqs: [
              {
                question:
                  '上游接入是方电讯（Chief Telecom AS17408）或 TPIX 交换中心是否代表大陆直连？',
                answer:
                  '不代表。路由经过 AS17408 或 TPIX / STUIX 只说明台湾本地与亚太国际交换充裕，大陆回程是否直连取决于商家是否额外采购海峡/港台直连带宽——有大陆直连需求选 TCSCloud Taipei Premium，纯落地解锁或配合前置中转可选 Lazco、筋斗雲或 NNC。',
              },
              {
                question:
                  '哪些台湾 VPS 能稳定直出解锁巴哈姆特动画疯、KKTV 与 Hami Video？',
                answer:
                  '动画疯与 Hami Video 对台湾本土 IP 校验较严：实测持有 APNIC 台湾原生 IPv4 的 Lazco（台北/台中）、筋斗雲 TWG1 以及修正定位的 TCSCloud Taipei Premium 均可 IPv4 直出全解；NNC TW LITE 则可通过其分配的台湾原生 IPv6 正常解锁动画疯、KKTV 与 Hami。',
              },
              {
                question:
                  '台湾 VPS 支持申请 BGP Session 或开放 25 邮局端口吗？',
                answer:
                  'Lazco 台北与台中 Compute 系列支持用户开通 BGP Session 并提供同平台 LIR 服务（需完成等级 1 实名 KYC），且默认连通 25 端口；筋斗雲 TWG1 与 TCSCloud 台北款实测出站 25 端口同样处于开放状态。',
              },
            ],
          };

    case 'NL':
      return isEn
        ? {
            seoTitle: `Netherlands VPS Benchmarks (${count} Amsterdam Plans: China Premium, 10TB & Port 25) · LowEndAFF`,
            description: `Amsterdam, Netherlands VPS benchmarks (${count} tested): compare EU CN2/9929/CMIN2 return (121–177ms), 10TB @ 1Gbps KVM, Port 25 open & NL IPv6 unlocks.`,
            lead: `Side-by-side comparison of ${count} Amsterdam, Netherlands VPS benchmarks across ${providerCount} providers${priceEn}—contrasting rare Europe-to-China tri-carrier premium return routing against high-traffic 10TB European KVM hosts with open Port 25.`,
            guide: {
              heading: 'Amsterdam Network Tiers & Buying Guide',
              intro:
                'Amsterdam is one of Europe’s densest internet exchange hubs (AMS-IX). Tested nodes serve three distinct use cases:',
              tiers: [
                {
                  label: 'Europe-to-China Premium Return',
                  badge: '121–177ms · CN2/9929/CMIN2',
                  detail:
                    'SnapStack (SaltyFish) Amsterdam ams.p1.mini ($6.50/mo, EPYC Genoa, 2.5G port) provides rare European tri-carrier premium China return routes, shaving 60–120ms and evening packet loss off standard EU paths.',
                },
                {
                  label: 'High-Traffic EU Hosting & Port 25',
                  badge: '10TB @ 1Gbps · 30k IOPS',
                  detail:
                    'Trivox Amsterdam KVM-1 (€3.99/mo, 30k 4K IOPS) delivers full 1Gbps European/trans-Atlantic throughput, 8/8 open outbound SMTP Port 25, and Dutch Native IPv6 streaming unlocks.',
                },
                {
                  label: 'Ultra-Budget Multi-Gigabit Annual KVM',
                  badge: '€9.99/yr LET · 6.4Gbps Burst',
                  detail:
                    'Chunkserve Amsterdam (€9.99/yr LET special / €1.30/mo regular) hits 3.0–6.47Gbps dual-stack burst with Port 25 open and Native NL IPv6 unlocks for lightweight European tasks.',
                },
              ],
            },
            faqs: [
              {
                question:
                  'What latency from Amsterdam to Mainland China is realistic?',
                answer:
                  'Physical fiber distance between Western Europe and Mainland China sets a floor around 120–145ms. China-optimized Amsterdam plans (SnapStack ams.p1.mini) achieve 121–177ms stable return RTT, whereas standard European international BGP typically lands at 210–300ms+.',
              },
              {
                question:
                  'Is outbound SMTP Port 25 open on tested Amsterdam VPS plans?',
                answer:
                  'All three currently benchmarked Amsterdam providers (SnapStack, Trivox, and Chunkserve) passed outbound Port 25 connectivity checks at test time—verify rDNS/PTR support and zero DNSBL listings in each review before running production mail.',
              },
              {
                question:
                  'How do Dutch streaming unlocks behave on Amsterdam Broadcast IPv4 vs Native IPv6?',
                answer:
                  'Many budget European hosts announce US-registered IPv4 prefixes in Amsterdam while assigning RIPE-registered Native Dutch IPv6; as measured on Trivox and Chunkserve, dual-stack clients unlock NL Netflix and Disney+ seamlessly via Native IPv6.',
              },
            ],
          }
        : {
            seoTitle: `荷兰阿姆斯特丹 VPS 测评汇总（${count} 款实测：欧洲三网精品回程 / 10TB 大流量 / 25 端口） · LowEndAFF`,
            description: `荷兰阿姆斯特丹 VPS 实测对比（${count} 款）：涵盖欧洲稀缺三网精品回程（121–177ms）、10TB 大流量千兆建站机与低价年付款，全系实测 25 端口连通与荷区 IPv6 解锁。`,
            lead: `横向汇总荷兰阿姆斯特丹 ${providerCount} 家服务商共 ${count} 款 VPS 实测记录${priceZh}，覆盖欧洲稀缺对华三网精品回程、10TB 大流量千兆欧美建站与全系开放 25 端口机型对比。`,
            guide: {
              heading: '荷兰阿姆斯特丹机房线路分级与选型导读',
              intro:
                '阿姆斯特丹依托欧洲核心交换中心（AMS-IX）拥有充裕的欧美骨干带宽，已测机型按回程与用途分为三档：',
              tiers: [
                {
                  label: '欧洲对华三网精品回程档',
                  badge: '121–177ms 直连回国',
                  detail:
                    'SnapStack（SaltyFish / 咸鱼云）阿姆斯特丹 ams.p1.mini（$6.50/月，EPYC Genoa，2.5G 口）提供欧洲少见的大陆三网商业精品回程，国内直连延迟压在 121–177ms，适合兼顾欧洲业务与国内直连管理。',
                },
                {
                  label: '10TB 大流量欧美建站与邮局档',
                  badge: '€3.99/月 · 3 万 IOPS · 通 25 端口',
                  detail:
                    'Trivox 阿姆斯特丹 KVM-1（€3.99/月起，10TB @ 1Gbps）本地 4K 随机达 3 万 IOPS，双栈欧美千兆跑满且 IPv4 出站 25 端口 8/8 全通，适合欧洲合规建站、自建邮局或国际中转。',
                },
                {
                  label: '超低价年付高突发玩具/落地档',
                  badge: '€9.99/年 · 6.47Gbps 突发',
                  detail:
                    'Chunkserve 阿姆斯特丹（LET 特价 €9.99/年，常规 €1.30/月起）提供双栈 3.0–6.47Gbps 大端口突发、IPv4 通 25 端口与荷兰原生 IPv6 流媒体解锁，适合轻量欧洲备份与实验用途。',
                },
              ],
            },
            faqs: [
              {
                question: '荷兰阿姆斯特丹 VPS 到中国大陆的正常物理延迟是多少？',
                answer:
                  '西欧到中国大陆的光缆物理极限延迟在 120–145ms 左右。走商业精品回程的阿姆斯特丹机型（如 SnapStack）实测三网延迟稳定在 121–177ms；普通欧洲国际线因跨洋绕美或公网拥塞，延迟通常在 210–300ms 以上。',
              },
              {
                question: '已测的荷兰阿姆斯特丹 VPS 是否开放 25 邮局端口？',
                answer:
                  '当前收录的三款阿姆斯特丹实测机型（SnapStack、Trivox 与 Chunkserve）在测试时出站 25 端口均处于开放连通状态；正式部署自建邮局前建议再结合单篇报告核对 DNSBL 黑名单记录与商家 PTR 反向解析支持政策。',
              },
              {
                question:
                  '欧洲低价机常见的广播 IPv4 + 原生 IPv6 组合如何解锁荷区流媒体？',
                answer:
                  '不少欧洲平价商家在 IPv4 上宣告美籍广播段，但同时分配 RIPE 原籍荷兰原生 IPv6（如 Trivox 与 Chunkserve）；在开启双栈优先 IPv6 分流后即可正常原生解锁荷区 Netflix 与 Disney+。',
              },
            ],
          };

    default:
      return undefined;
  }
}
