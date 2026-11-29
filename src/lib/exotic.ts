import type { Locale } from './i18n.ts';
import { EXOTIC_TERRITORIES_EN, EXOTIC_ZONES_EN } from './exotic-en.ts';

let exoticTerritoryCodes: Set<string> | undefined;

export function isExoticTerritoryCode(code?: string): boolean {
  if (!code || code === 'unspecified') return false;
  exoticTerritoryCodes ??= new Set(EXOTIC_TERRITORIES.map((t) => t.code));
  return exoticTerritoryCodes.has(code.trim().toUpperCase());
}

/** Include a post in 奇葩小国 only when its country belongs to the 44-territory episode list (unless explicitly overridden via frontmatter `exotic`). */
export function isExoticPost(post: {
  data: { exotic?: boolean; country?: string };
}): boolean {
  if (typeof post.data.exotic === 'boolean') {
    return post.data.exotic;
  }
  return isExoticTerritoryCode(post.data.country);
}

export type ExoticZone = 'africa' | 'latam' | 'europe' | 'asia';
export type ExoticTier = 'T1' | 'T2' | 'T3';
export type ExoticFilterId = ExoticZone | 'all' | 'unlocked' | 'tier-t1';

export const EXOTIC_ZONES: Array<{ id: ExoticFilterId; label: string }> = [
  { id: 'all', label: '全部图鉴' },
  { id: 'unlocked', label: '已点亮' },
  { id: 'tier-t1', label: 'T1 现成可买' },
  { id: 'africa', label: '非洲与红海' },
  { id: 'latam', label: '拉美与加勒比' },
  { id: 'europe', label: '欧洲与地中海' },
  { id: 'asia', label: '亚太与中东' },
];

export interface ExoticEpisode {
  ep: string;
  bvid: string;
  title: string;
}

export interface ExoticTerritory {
  code: string;
  zone: ExoticZone;
  tier: ExoticTier;
  epBadge: string;
  name: string;
  city: string;
  tag: string;
  rarity: string;
  rttHint: string;
  cable: string;
  note: string;
  episodes: ExoticEpisode[];
}

/**
 * 44 canonical ISO countries/territories parsed from 小约翰可汗《奇葩小国》
 * season_id=665 (Episodes 01–53), ordered chronologically by debut episode.
 */
export const EXOTIC_TERRITORIES: ExoticTerritory[] = [
  {
    code: 'AL',
    zone: 'europe',
    tier: 'T1',
    epBadge: '#01-02',
    name: '阿尔巴尼亚',
    city: '地拉那',
    tag: '亚得里亚海巴尔干冷门站',
    rarity: 'T1 现成可买 · 亚得里亚海走廊',
    rttHint: '~215 ms',
    cable: 'Bari-Durres 跨海光缆与巴尔干陆缆',
    note: '合集开篇之国。地处巴尔干半岛西南角，国际流量多经都拉斯跨亚得里亚海直抵意大利巴里与米兰 MIX，再北上法兰克福，东欧小众 KVM 商家常驻于此。',
    episodes: [
      {
        ep: '01',
        bvid: 'BV1Uy4y1S7Eq',
        title: '如何用外交得罪所有大国？',
      },
      {
        ep: '02',
        bvid: 'BV1aA411s7i7',
        title: '庞氏骗局是怎么搞垮一个国家的？',
      },
    ],
  },
  {
    code: 'KM',
    zone: 'africa',
    tier: 'T3',
    epBadge: '#03',
    name: '科摩罗',
    city: '莫罗尼',
    tag: '莫桑比克海峡北口火山群岛',
    rarity: 'T3 骨灰传说 · 香料群岛孤网',
    rttHint: '~265 ms',
    cable: 'EASSy / 2Africa / Avassa 海峡光缆',
    note: '扼守莫桑比克海峡北口的印度洋岛国，曾多次上演雇佣兵包办政变的荒诞史；国际带宽依赖东非 EASSy 与 2Africa 海缆分支，商业云主机几乎空白。',
    episodes: [
      {
        ep: '03',
        bvid: 'BV1FK4y1j7SB',
        title: '非洲小国是怎么实现赛博朋克的？',
      },
    ],
  },
  {
    code: 'GM',
    zone: 'africa',
    tier: 'T3',
    epBadge: '#04',
    name: '冈比亚',
    city: '班珠尔',
    tag: '塞内加尔腹地狭长河口网',
    rarity: 'T3 骨灰传说 · 西非河道狭长国',
    rttHint: '~285 ms',
    cable: 'ACE（Africa Coast to Europe）西非海缆',
    note: '非洲大陆面积最小的主权国，国土沿冈比亚河嵌入塞内加尔腹地；接入 ACE 海缆后直通里斯本与巴黎，但本地自治域极少对外售卖独立或虚拟主机。',
    episodes: [
      {
        ep: '04',
        bvid: 'BV1xf4y1C7Mc',
        title: '22万美元，去冈比亚当总统！',
      },
    ],
  },
  {
    code: 'NR',
    zone: 'asia',
    tier: 'T3',
    epBadge: '#05',
    name: '瑙鲁',
    city: '亚伦',
    tag: '赤道太平洋磷矿珊瑚孤岛',
    rarity: 'T3 骨灰传说 · 21 平方公里微型岛国',
    rttHint: '~290–520 ms',
    cable: 'EMC 东密克罗尼西亚海缆建设中 / 卫星回传',
    note: '曾凭鸟粪磷矿一夜暴富的赤道孤岛，长期依赖高延迟卫星网关与邻岛中继，近年推进东密克罗尼西亚海底光缆汇入关岛主干，公网 IPv4 一号难求。',
    episodes: [
      {
        ep: '05',
        bvid: 'BV1yU4y1x7xq',
        title: '如何靠捡屎成为世界首富？',
      },
    ],
  },
  {
    code: 'CD',
    zone: 'africa',
    tier: 'T3',
    epBadge: '#07',
    name: '刚果（金）',
    city: '金沙萨',
    tag: '37 公里海岸挤满全国海缆口',
    rarity: 'T3 骨灰传说 · 穆安达狭长出海咽喉',
    rttHint: '~295 ms',
    cable: 'WACS / Equiano / 2Africa（穆安达登陆）',
    note: '非洲第二大国却仅有约 37 公里大西洋岸线，全国跨洋海缆悉数挤在河口小镇穆安达上岸，再沿刚果河走廊回传金沙萨，骨干咽喉效应极为典型。',
    episodes: [
      {
        ep: '07',
        bvid: 'BV1Cz4y1S7M8',
        title: '豹纹，内战，贪官与贫民窟潮人',
      },
    ],
  },
  {
    code: 'CG',
    zone: 'africa',
    tier: 'T3',
    epBadge: '#07',
    name: '刚果（布）',
    city: '布拉柴维尔',
    tag: '刚果河对岸萨普雅痞双城网',
    rarity: 'T3 骨灰传说 · 黑角港大西洋海缆门户',
    rttHint: '~285 ms',
    cable: 'WACS / 2Africa 黑角（Pointe-Noire）站',
    note: '布拉柴维尔与金沙萨隔刚果河相望，构成全球距离最近的一对主权首都；外海深水港黑角登陆 WACS 与 2Africa 海缆，路由常绕行法国马赛或伦敦。',
    episodes: [
      {
        ep: '07',
        bvid: 'BV1Cz4y1S7M8',
        title: '豹纹，内战，贪官与贫民窟潮人',
      },
    ],
  },
  {
    code: 'LI',
    zone: 'europe',
    tier: 'T2',
    epBadge: '#08',
    name: '列支敦士登',
    city: '瓦杜兹',
    tag: '曾标价七万美元包夜的双重内陆国',
    rarity: 'T2 小众蹲守 · 阿尔卑斯金融低延迟网',
    rttHint: '~205 ms',
    cable: '苏黎世 SwissIX 与维也纳双路由陆缆',
    note: '全球仅有的两个双重内陆国之一，夹在瑞士与奥地利之间；本地光纤直通苏黎世金融交换中心，回程延迟媲美西欧大机房，偶有精品离岸小鸡放货。',
    episodes: [
      {
        ep: '08',
        bvid: 'BV1Cf4y167A2',
        title: '七万美元一晚上，当把国王爽一爽？',
      },
    ],
  },
  {
    code: 'MC',
    zone: 'europe',
    tier: 'T1',
    epBadge: '#08',
    name: '摩纳哥',
    city: '蒙特卡洛',
    tag: '两平方公里直插亚欧海缆主干',
    rarity: 'T1 现成可买 · 蔚蓝海岸高密光纤城邦',
    rttHint: '~205 ms',
    cable: 'Europe India Gateway（EIG）及法国马赛陆缆',
    note: '毗邻地中海第一大海缆登陆港马赛，面积仅约两平方公里却直接建有 EIG 跨洲海缆登陆站，Monaco Telecom 自治域在路由追踪中辨识度极高。',
    episodes: [
      {
        ep: '08',
        bvid: 'BV1Cf4y167A2',
        title: '七万美元一晚上，当把国王爽一爽？',
      },
    ],
  },
  {
    code: 'VA',
    zone: 'europe',
    tier: 'T3',
    epBadge: '#08',
    name: '梵蒂冈',
    city: '梵蒂冈城',
    tag: '0.44 平方公里最小主权 AS 标本',
    rarity: 'T3 骨灰传说 · 绝无商业机柜的终极圣杯',
    rttHint: '~215 ms',
    cable: '罗马城域光纤直连意大利骨干网',
    note: '全球面积最小的主权实体，虽拥有独立 `.va` 顶级域与专属自治域 AS8978，但完全不对外经营商业 IDC 托管，属于集邮玩家纯观赏级传说标本。',
    episodes: [
      {
        ep: '08',
        bvid: 'BV1Cf4y167A2',
        title: '七万美元一晚上，当把国王爽一爽？',
      },
    ],
  },
  {
    code: 'CF',
    zone: 'africa',
    tier: 'T3',
    epBadge: '#09',
    name: '中非共和国',
    city: '班吉',
    tag: '非洲大陆几何中心跨境陆缆',
    rarity: 'T3 骨灰传说 · 全境活跃 IPv4 不足一 B 段',
    rttHint: '~320 ms',
    cable: '中非骨干陆缆经喀麦隆杜阿拉转接下海',
    note: '深锁非洲腹地的内陆国，长期依赖高延迟卫星网关，近年才贯通经喀麦隆接入大西洋海缆的跨境陆地光纤，公网商业服务器近乎绝迹。',
    episodes: [
      {
        ep: '09',
        bvid: 'BV1wf4y1r7sr',
        title: '因为一封信他去非洲当了一把气氛组',
      },
    ],
  },
  {
    code: 'UG',
    zone: 'africa',
    tier: 'T2',
    epBadge: '#10',
    name: '乌干达',
    city: '坎帕拉',
    tag: '维多利亚湖畔东非陆缆汇聚点',
    rarity: 'T2 小众蹲守 · 东非内陆交换中心',
    rttHint: '~255 ms',
    cable: '经肯尼亚蒙巴萨与坦桑尼亚双陆缆出海',
    note: '虽为东非内陆国，但坎帕拉运营着成熟的本地交换中心 UIXP，国际流量东出内罗毕汇入蒙巴萨 PEACE 与 EASSy 海缆，部分非洲区域云商偶有节点。',
    episodes: [
      {
        ep: '10',
        bvid: 'BV1Pp4y1W7rc',
        title: '一个精苏当了乌干达总统会怎样？',
      },
    ],
  },
  {
    code: 'HN',
    zone: 'latam',
    tier: 'T2',
    epBadge: '#11',
    name: '洪都拉斯',
    city: '特古西加尔巴',
    tag: '北岸加勒比海缆直连迈阿密',
    rarity: 'T2 小众蹲守 · 中美洲香蕉共和国走廊',
    rttHint: '~255 ms',
    cable: 'Maya-1 / ARCOS-1 加勒比海缆（科尔特斯港）',
    note: '北岸科尔特斯港与特拉双站登陆 Maya-1 及 ARCOS-1 环加勒比海缆，国际路由清一色北上美国迈阿密交换中心，再横跨北美与太平洋回程。',
    episodes: [
      {
        ep: '11',
        bvid: 'BV1b54y1Y72n',
        title: '香蕉共和国的足球战争',
      },
    ],
  },
  {
    code: 'GQ',
    zone: 'africa',
    tier: 'T3',
    epBadge: '#12',
    name: '赤道几内亚',
    city: '马拉博',
    tag: '首都孤悬外海火山岛的西语国',
    rarity: 'T3 骨灰传说 · 岛陆分离跨海光缆网',
    rttHint: '~305 ms',
    cable: 'ACE 西非海缆与 Ceiba 岛陆跨海光缆',
    note: '非洲唯一以西班牙语为官方语言的国家，重要政经中心马拉博位于外海比奥科岛，依靠 Ceiba 海缆连接大陆巴塔并汇入 ACE 国际海底光缆。',
    episodes: [
      {
        ep: '12',
        bvid: 'BV1Fz4y117pV',
        title: '反了反了！赘婿总统噬主了！',
      },
    ],
  },
  {
    code: 'HT',
    zone: 'latam',
    tier: 'T3',
    epBadge: '#13',
    name: '海地',
    city: '太子港',
    tag: '加勒比地震飓风带脆弱链路',
    rarity: 'T3 骨灰传说 · 伊斯帕尼奥拉岛西侧弱网',
    rttHint: '~275 ms',
    cable: 'Fibralink / BDSNi 海缆及多米尼加跨境陆缆',
    note: '与多米尼加共处一岛却网络基建悬殊，国际带宽主要经牙买加支线海缆或跨陆界借道圣多明各出海，电力保障与骨干韧性长期处于极限状态。',
    episodes: [
      {
        ep: '13',
        bvid: 'BV1Mp4y1h7ii',
        title: '人 民 慈 父 杜 瓦 利 埃',
      },
    ],
  },
  {
    code: 'PH',
    zone: 'asia',
    tier: 'T1',
    epBadge: '#14-15',
    name: '菲律宾',
    city: '马尼拉',
    tag: '紧邻华南却常绕港新的岛链网',
    rarity: 'T1 现成可买 · 吕宋海峡海缆密集区',
    rttHint: '~55–120 ms',
    cable: 'SEA-US / Jupiter / EAC-C2C / APG 吕宋海缆群',
    note: '吕宋岛西岸与北岸汇聚十余条跨太平洋与东亚海缆，直连香港时物理延迟仅 30–50ms，但本地 PLDT 与 Globe 间互联策略常令回程绕道新加坡甚至美西。',
    episodes: [
      {
        ep: '14',
        bvid: 'BV16K4y1T76x',
        title: '菲律宾总统是亚洲首富吗？',
      },
      {
        ep: '15',
        bvid: 'BV1nK4y1m7FT',
        title: '冈比亚式执法实践：以菲律宾为例',
      },
    ],
  },
  {
    code: 'ET',
    zone: 'africa',
    tier: 'T2',
    epBadge: '#16',
    name: '埃塞俄比亚',
    city: '亚的斯亚贝巴',
    tag: '借道吉布提出海的东非屋脊网',
    rarity: 'T2 小众蹲守 · 人口过亿的最大内陆国',
    rttHint: '~245 ms',
    cable: '经吉布提红海十缆枢纽跨境陆缆出境',
    note: '失去红海岸线后成为全球人口最多的内陆国，国际互联网流量高度仰赖通往吉布提港的铁路伴行陆缆，再汇入 PEACE 或 AAE-1 海缆直奔欧亚。',
    episodes: [
      {
        ep: '16',
        bvid: 'BV1954y1b7N5',
        title: '东非高原会上演一出《你的名字》吗',
      },
    ],
  },
  {
    code: 'SO',
    zone: 'africa',
    tier: 'T3',
    epBadge: '#16',
    name: '索马里',
    city: '摩加迪沙',
    tag: '非洲最长海岸线与新世代海缆站',
    rarity: 'T3 骨灰传说 · 非洲之角私营电信奇观',
    rttHint: '~240 ms',
    cable: '2Africa / PEACE / EASSy / DARE1 海缆',
    note: '坐拥非洲大陆最长的印度洋与亚丁湾海岸线，近年摩加迪沙与柏培拉相继登陆 PEACE、2Africa 等高速海缆，私营电信与移动支付在动荡中逆势生长。',
    episodes: [
      {
        ep: '16',
        bvid: 'BV1954y1b7N5',
        title: '东非高原会上演一出《你的名字》吗',
      },
    ],
  },
  {
    code: 'AR',
    zone: 'latam',
    tier: 'T1',
    epBadge: '#17',
    name: '阿根廷',
    city: '布宜诺斯艾利斯',
    tag: '赛博故乡与南大西洋海缆终端',
    rarity: 'T1 现成可买 · 阿区原生流媒体圣地',
    rttHint: '~310–350 ms',
    cable: 'Firmina / Tannat / Malbec / GlobeNet 海缆',
    note: '前几年因低价数字订阅被全球玩家奉为“赛博故乡”。拉斯托尼纳斯海滩汇聚全国海缆登陆站，从国内访问需跨越太平洋、北美大陆与南大西洋，往返逾三万公里。',
    episodes: [
      {
        ep: '17',
        bvid: 'BV1ro4y1f7x4',
        title: '偷袭救不了阿根廷老铁',
      },
    ],
  },
  {
    code: 'LY',
    zone: 'africa',
    tier: 'T2',
    epBadge: '#18',
    name: '利比亚',
    city: '的黎波里',
    tag: '跨越地中海直连西西里与克里特',
    rarity: 'T2 小众蹲守 · 地中海南岸近欧跳板',
    rttHint: '~235 ms',
    cable: 'Italy-Libya / Europe India Gateway / Silphium',
    note: '的黎波里与班加西隔海直通意大利马扎拉与希腊克里特岛，到南欧物理光程仅十余毫秒，但受限于国营 LTT 国际出口统筹，对外售卖的云主机相当稀缺。',
    episodes: [
      {
        ep: '18',
        bvid: 'BV1qi4y1A76i',
        title: '人 间 之 屑 卡 扎 菲',
      },
    ],
  },
  {
    code: 'CU',
    zone: 'latam',
    tier: 'T3',
    epBadge: '#19',
    name: '古巴',
    city: '哈瓦那',
    tag: '距佛罗里达百余公里却绕加勒比出海',
    rarity: 'T3 骨灰传说 · 制裁封锁下的双海缆孤岛',
    rttHint: '~310 ms',
    cable: 'ALBA-1（委内瑞拉—古巴）与 Arimao 海缆',
    note: '虽距美东基韦斯特仅约 150 公里却无法直插迈阿密光缆，早年靠委内瑞拉跨海铺设的 ALBA-1 告别纯卫星网，2023 年再添连往法属马提尼克的 Arimao 海缆。',
    episodes: [
      {
        ep: '19',
        bvid: 'BV1kA411G7jg',
        title: '古 巴 人 民 真 蒸 汽',
      },
    ],
  },
  {
    code: 'AF',
    zone: 'asia',
    tier: 'T3',
    epBadge: '#20-21',
    name: '阿富汗',
    city: '喀布尔',
    tag: '兴都库什山脉五向跨境陆缆网',
    rarity: 'T3 骨灰传说 · 欧亚腹地高原环网',
    rttHint: '~230 ms',
    cable: '经巴基斯坦托尔哈姆、伊朗及中亚跨境陆缆',
    note: '深处亚洲腹地的山地内陆国，国家光纤环网翻越高海拔山口，国际上游主要借道巴基斯坦卡拉奇海缆以及伊朗、乌兹别克斯坦陆缆，商业托管难觅踪迹。',
    episodes: [
      {
        ep: '20',
        bvid: 'BV1v54y1L7zf',
        title: '勋宗能不能做阿富汗的 sugar daddy？',
      },
      {
        ep: '21',
        bvid: 'BV1bq4y1j7pt',
        title: '勋宗与阿明 の 难解情缘',
      },
    ],
  },
  {
    code: 'PA',
    zone: 'latam',
    tier: 'T1',
    epBadge: '#22',
    name: '巴拿马',
    city: '巴拿马城',
    tag: '沿运河走廊贯通两洋的七缆枢纽',
    rarity: 'T1 现成可买 · 美洲南北流量十字路口',
    rttHint: '~235 ms',
    cable: 'Curie / PAC / South America-1 / Maya-1 运河走廊',
    note: '狭窄地峡让多条环南美与跨加勒比海缆得以沿巴拿马运河走廊陆地直穿两洋，使巴拿马城成为中美洲数据中心与抗投诉离岸主机最活跃的集散地。',
    episodes: [
      {
        ep: '22',
        bvid: 'BV1By4y1u7dX',
        title: '诺列加爱不爱听摇滚乐？',
      },
    ],
  },
  {
    code: 'BJ',
    zone: 'africa',
    tier: 'T3',
    epBadge: '#23',
    name: '贝宁',
    city: '科托努',
    tag: '几内亚湾北岸内陆国借道门户',
    rarity: 'T3 骨灰传说 · 西非海岸狭长走廊',
    rttHint: '~285 ms',
    cable: 'SAT-3/WASC / ACE / 2Africa（科托努站）',
    note: '经济中心科托努汇聚 SAT-3、ACE 与 2Africa 多条海缆，并向北延伸陆地干线为尼日尔等内陆邻国提供出海带宽，去程多经巴黎或里斯本转接。',
    episodes: [
      {
        ep: '23',
        bvid: 'BV1RX4y1A7dZ',
        title: '一个伞兵的权力之路',
      },
    ],
  },
  {
    code: 'BF',
    zone: 'africa',
    tier: 'T3',
    epBadge: '#24-25',
    name: '布基纳法索',
    city: '瓦加杜古',
    tag: '萨赫勒内陆六邻国陆缆接力网',
    rarity: 'T3 骨灰传说 · 桑卡拉故土西非腹地网',
    rttHint: '~295 ms',
    cable: '经科特迪瓦、加纳与贝宁跨境陆缆出海',
    note: '地处西非萨赫勒腹地的内陆国，无海岸线但与六个国家接壤，国际数据包向南跨越国境抵达阿比让或阿克拉海底光缆站后方能北上欧洲骨干。',
    episodes: [
      {
        ep: '24',
        bvid: 'BV1654y1n7c4',
        title: '什么样的殖民地能薅法国羊毛？',
      },
      {
        ep: '25',
        bvid: 'BV11L411H7o7',
        title: '非洲的切格瓦拉是谁？',
      },
    ],
  },
  {
    code: 'CL',
    zone: 'latam',
    tier: 'T1',
    epBadge: '#26-27',
    name: '智利',
    city: '圣地亚哥',
    tag: '初代控制论网络故地与南美西岸枢纽',
    rarity: 'T1 现成可买 · 南美对华延迟最低梯队',
    rttHint: '~265–295 ms',
    cable: 'Curie / Mistral / SAm-1 瓦尔帕莱索太平洋海缆',
    note: '1971 年曾孕育出人类早期实时经济控制网 Cybersyn；如今瓦尔帕莱索经 Curie 等太平洋海缆直达美西洛杉矶，还规划跨南太平洋直连大洋洲的 Humboldt 海缆。',
    episodes: [
      {
        ep: '26',
        bvid: 'BV13h411B7AV',
        title: '谁会说阿连德是小萝莉？',
      },
      {
        ep: '27',
        bvid: 'BV1DM4y157xY',
        title: '智利的911事件是什么？',
      },
    ],
  },
  {
    code: 'IL',
    zone: 'asia',
    tier: 'T1',
    epBadge: '#28',
    name: '以色列',
    city: '特拉维夫',
    tag: '东地中海分流苏伊士的光缆新走廊',
    rarity: 'T1 现成可买 · 直通马赛与巴里的技术中枢',
    rttHint: '~215 ms',
    cable: 'Blue-Raman / Jonah / Tamares 地中海—红海走廊',
    note: '特拉维夫与海法经 Jonah 海缆直通意大利与法国马赛，推进中的 Blue-Raman 光缆更横穿内盖夫沙漠连接红海埃拉特，成为绕开苏伊士单点瓶颈的新通路。',
    episodes: [
      {
        ep: '28',
        bvid: 'BV1Pq4y1o7sV',
        title: '耶路撒冷究竟是谁老家？',
      },
    ],
  },
  {
    code: 'EG',
    zone: 'africa',
    tier: 'T1',
    epBadge: '#29-31',
    name: '埃及',
    city: '开罗',
    tag: '承载亚欧逾九成跨洲流量的两海地峡',
    rarity: 'T1 现成可买 · 亚欧互联网命脉总闸门',
    rttHint: '~210 ms',
    cable: 'AAE-1 / PEACE / SeaMeWe-5 / 2Africa 苏伊士走廊',
    note: '全球海缆版图最关键的物理咽喉：十余条亚欧主干海缆悉数在红海扎法拉纳登陆，经尼罗河三角洲陆缆穿行至地中海亚历山大港再奔赴马赛。',
    episodes: [
      {
        ep: '29',
        bvid: 'BV1934y1m7x4',
        title: '纳赛尔和苏穗宗是什么关系？',
      },
      {
        ep: '30',
        bvid: 'BV1WR4y1476q',
        title: '纳赛尔跟勋宗关系如何？',
      },
      {
        ep: '31',
        bvid: 'BV1iL411L7j2',
        title: '埃及垦荒公司能整什么活？',
      },
    ],
  },
  {
    code: 'SR',
    zone: 'latam',
    tier: 'T2',
    epBadge: '#32',
    name: '苏里南',
    city: '帕拉马里博',
    tag: '南美北岸唯一荷语国海缆支线',
    rarity: 'T2 小众蹲守 · 圭亚那盾地小众节点',
    rttHint: '~285 ms',
    cable: 'Suriname-Guyana（SG-SCS）/ Deep Blue One',
    note: '南美洲面积最小的主权国家且通用荷兰语，国际带宽由国营 Telesur 经 SG-SCS 与 Deep Blue 海缆北上特立尼达，再汇入迈阿密北美骨干。',
    episodes: [
      {
        ep: '32',
        bvid: 'BV1gq4y1w7pg',
        title: '什么殖民地要宗主国求着独立？',
      },
    ],
  },
  {
    code: 'GA',
    zone: 'africa',
    tier: 'T2',
    epBadge: '#33-34',
    name: '加蓬',
    city: '利伯维尔',
    tag: '赤道西非高光纤普及法语枢纽',
    rarity: 'T2 小众蹲守 · 几内亚湾南侧海缆站',
    rttHint: '~285 ms',
    cable: 'ACE / SAT-3/WASC / 2Africa（利伯维尔站）',
    note: '横跨赤道的资源型小国，利伯维尔与让蒂尔港双城接入 ACE 及 2Africa 海缆，互联网普及率居中部非洲前列，国际路由高度亲近巴黎交换节点。',
    episodes: [
      {
        ep: '33',
        bvid: 'BV1Qb4y1s75W',
        title: '非洲定制裤腰带是什么样的？',
      },
      {
        ep: '34',
        bvid: 'BV1Ha411h7pK',
        title: '非洲的赌债应该怎么还？',
      },
    ],
  },
  {
    code: 'DO',
    zone: 'latam',
    tier: 'T2',
    epBadge: '#35',
    name: '多米尼加',
    city: '圣多明各',
    tag: '东连波多黎各、北通迈阿密的加勒比枢纽',
    rarity: 'T2 小众蹲守 · 大安的列斯群岛数据中心岛',
    rttHint: '~245 ms',
    cable: 'AMX-1 / Antillas-1 / ARCOS-1 / Fibralink 海缆',
    note: '圣多明各与普拉塔港汇聚多条环加勒比与跨美洲海缆，经波多黎各圣胡安直抵美东，拥有加勒比海岛中少见的 Tier-III 认证商业数据中心。',
    episodes: [
      {
        ep: '35',
        bvid: 'BV1sB4y1m73m',
        title: '祖 国 恩 人 特 鲁 希 略',
      },
    ],
  },
  {
    code: 'ER',
    zone: 'africa',
    tier: 'T3',
    epBadge: '#36',
    name: '厄立特里亚',
    city: '阿斯马拉',
    tag: '红海十缆擦门而过却零登陆的数字孤岛',
    rarity: 'T3 骨灰传说 · 全球互联网渗透率最低国之一',
    rttHint: '~450–650 ms',
    cable: '无主干海缆登陆 · 依赖卫星与窄带网关',
    note: '全球海缆地理学最大反差：门外红海航道海底躺满十余条亚欧百 T 级光缆，本国却无一主干登陆站且长期未普及民用移动数据网，公网可达性近乎为零。',
    episodes: [
      {
        ep: '36',
        bvid: 'BV1ZZ4y1h7f2',
        title: '现代史上最没有意义的战争是怎么打的？',
      },
    ],
  },
  {
    code: 'LR',
    zone: 'africa',
    tier: 'T3',
    epBadge: '#38-39',
    name: '利比里亚',
    city: '蒙罗维亚',
    tag: '全球方便旗船籍大国却靠单缆维系',
    rarity: 'T3 骨灰传说 · 蒙罗维亚单站海缆风险样本',
    rttHint: '~290 ms',
    cable: 'ACE（Africa Coast to Europe）蒙罗维亚站',
    note: '全国国际带宽长期系于蒙罗维亚登陆的单条 ACE 海底光缆，过往曾因单点海缆受损触发全国级断网，是研究西非海缆冗余演进的典型样本。',
    episodes: [
      {
        ep: '38',
        bvid: 'BV1w94y1D7W8',
        title: '非洲小美国是哪里？',
      },
      {
        ep: '39',
        bvid: 'BV1Sr4y1L7nr',
        title: '首尔大学博士如何当非洲仁君？',
      },
    ],
  },
  {
    code: 'CI',
    zone: 'africa',
    tier: 'T2',
    epBadge: '#40',
    name: '科特迪瓦',
    city: '阿比让',
    tag: '阿比让五缆齐聚的法语西非心脏',
    rarity: 'T2 小众蹲守 · 西非商业 IDC 密集门户',
    rttHint: '~270 ms',
    cable: '2Africa / Equiano / WACS / ACE / MainOne',
    note: '阿比让汇聚 WACS、ACE、MainOne、Equiano 与 2Africa 五条以上跨洋光缆，是法语西非机房与交换中心最成熟的节点，偶可购入本土云实例。',
    episodes: [
      {
        ep: '40',
        bvid: 'BV1Jt4y1J7wX',
        title: '非 州 圣 人 博 瓦 尼',
      },
    ],
  },
  {
    code: 'GD',
    zone: 'latam',
    tier: 'T3',
    epBadge: '#41',
    name: '格林纳达',
    city: '圣乔治',
    tag: '东加勒比向风群岛串联海缆站',
    rarity: 'T3 骨灰传说 · 香料群岛袖珍自治域',
    rttHint: '~275 ms',
    cable: 'ECFS（东加勒比光纤系统）/ SCF 海缆',
    note: '位于向风群岛南端，依托串联十余座小安的列斯岛屿的 ECFS 与 Southern Caribbean Fiber 光缆北连波多黎各、南接特立尼达，商业公网宿主机极少。',
    episodes: [
      {
        ep: '41',
        bvid: 'BV1YN4y1N76N',
        title: '哪国总理登上过UFO？',
      },
    ],
  },
  {
    code: 'IS',
    zone: 'europe',
    tier: 'T1',
    epBadge: '#42',
    name: '冰岛',
    city: '雷克雅未克',
    tag: '极圈火山地热绿电与隐私托管圣地',
    rarity: 'T1 现成可买 · 北大西洋绿电跳板',
    rttHint: '~240 ms',
    cable: 'FARICE-1 / DANICE / IRIS / Greenland Connect',
    note: '凭借火山地热与冰川水电实现全绿电自然冷却，经 IRIS（爱尔兰）、FARICE（苏格兰）与 DANICE（丹麦）三路海缆直通欧洲骨干，隐私主机商云集。',
    episodes: [
      {
        ep: '42',
        bvid: 'BV1r24y1y7r6',
        title: '哪个国家专克带英？',
      },
    ],
  },
  {
    code: 'TD',
    zone: 'africa',
    tier: 'T3',
    epBadge: '#43-44',
    name: '乍得',
    city: '恩贾梅纳',
    tag: '撒哈拉南缘跨千公里陆缆接力网',
    rarity: 'T3 骨灰传说 · 丰田皮卡故地沙漠内陆网',
    rttHint: '~315 ms',
    cable: '经喀麦隆克里比与苏丹港双跨境陆缆出海',
    note: '深居撒哈拉南缘与中非盆地交界，数据包需穿越上千公里陆地光纤抵达喀麦隆大西洋岸或苏丹红海岸方能下海，沿途跳数与抖动极具挑战。',
    episodes: [
      {
        ep: '43',
        bvid: 'BV1sP4y197HU',
        title: '卡扎菲的野望在哪里？',
      },
      {
        ep: '44',
        bvid: 'BV1D44y1R7oC',
        title: '丰田皮卡为什么在非洲是军火？',
      },
    ],
  },
  {
    code: 'GF',
    zone: 'latam',
    tier: 'T2',
    epBadge: '#45',
    name: '法属圭亚那',
    city: '卡宴',
    tag: '赤道库鲁航天港直连欧洲的飞地网',
    rarity: 'T2 小众蹲守 · 南美大陆上的欧盟路由',
    rttHint: '~285 ms',
    cable: 'EllaLink 支线 / Kanawa / Americas-II 海缆',
    note: '欧洲阿丽亚娜火箭发射场所在地；接入 EllaLink 海缆支线后可不绕北美直接跨大西洋抵达葡萄牙与法国，路由呈现奇特的“身在南美、直归欧盟”拓扑。',
    episodes: [
      {
        ep: '45',
        bvid: 'BV1uD4y1A7Mp',
        title: '哪国会为了龙虾打一仗？',
      },
    ],
  },
  {
    code: 'PT',
    zone: 'europe',
    tier: 'T1',
    epBadge: '#46',
    name: '葡萄牙',
    city: '里斯本',
    tag: '欧非拉三大洲跨洋光缆总登陆港',
    rarity: 'T1 现成可买 · 欧洲大陆最西端海缆巨港',
    rttHint: '~225 ms',
    cable: '2Africa / Equiano / EllaLink / WACS 大西洋母港',
    note: '里斯本周边的卡卡维洛斯、塞辛布拉与锡尼什汇聚了通往巴西（EllaLink）、西非与南非（Equiano、2Africa）的超级海缆群，高性价比本地 VPS 极易入手。',
    episodes: [
      {
        ep: '46',
        bvid: 'BV19g4y177co',
        title: '20世纪的“哲学王”是谁？',
      },
    ],
  },
  {
    code: 'TL',
    zone: 'asia',
    tier: 'T3',
    epBadge: '#47',
    name: '东帝汶',
    city: '帝力',
    tag: '告别纯卫星时代的帝汶海新生节点',
    rarity: 'T3 骨灰传说 · 21 世纪亚洲最年轻国家',
    rttHint: '~195–380 ms',
    cable: 'TLSSC（帝力—澳大利亚达尔文）与印尼陆缆',
    note: '2002 年独立建国后长期受困于高价卫星带宽与跨境微波，直至近年连接澳大利亚达尔文港的首条海底光缆落地帝力，本地公网服务器仍极其罕见。',
    episodes: [
      {
        ep: '47',
        bvid: 'BV1No4y1G7t3',
        title: '亚洲最年轻的国家在哪里？',
      },
    ],
  },
  {
    code: 'NI',
    zone: 'latam',
    tier: 'T2',
    epBadge: '#48-49',
    name: '尼加拉瓜',
    city: '马那瓜',
    tag: '同时坐拥太平洋与加勒比双岸海缆',
    rarity: 'T2 小众蹲守 · 中美洲湖泊火山双洋网',
    rttHint: '~255 ms',
    cable: 'South America-1（太平洋侧）与 ARCOS-1（加勒比侧）',
    note: '西岸圣胡安德尔苏尔接入环南美 SAm-1 光缆、东岸布卢菲尔兹接入加勒比 ARCOS-1 环网，上游集中汇聚迈阿密，偶有中美洲区域商提供本地原生 IP。',
    episodes: [
      {
        ep: '48',
        bvid: 'BV1U94y147wU',
        title: '索尼集团在美洲有什么业务？',
      },
      {
        ep: '49',
        bvid: 'BV1Wz4y1L7zE',
        title: '「小塔乔」的资产有多少？',
      },
    ],
  },
  {
    code: 'BI',
    zone: 'africa',
    tier: 'T3',
    epBadge: '#50',
    name: '布隆迪',
    city: '布琼布拉',
    tag: '坦噶尼喀湖畔大裂谷深处内陆网',
    rarity: 'T3 骨灰传说 · 跨越坦桑尼亚出海的高原网',
    rttHint: '~275 ms',
    cable: '经坦桑尼亚达累斯萨拉姆与卢旺达跨境陆缆',
    note: '地处东非大裂谷腹地的内陆小国，国家光纤骨干网向东借道坦桑尼亚达累斯萨拉姆接入 SEACOM 与 EASSy 印度洋海缆，对外商业 IDC 几乎空白。',
    episodes: [
      {
        ep: '50',
        bvid: 'BV1MG411r7FZ',
        title: '世界最穷国家是哪个？',
      },
    ],
  },
  {
    code: 'CY',
    zone: 'europe',
    tier: 'T1',
    epBadge: '#51',
    name: '塞浦路斯',
    city: '利马索尔 / 尼科西亚',
    tag: '南北绿线分治下的十缆十字岛',
    rarity: 'T1 现成可买 · 东地中海热门离岸机房岛',
    rttHint: '~205 ms',
    cable: 'PEACE / SEA-ME-WE-3 / Alexandros / Cadmos',
    note: '南部利马索尔与耶罗斯基普汇聚十余条欧亚中东海缆，是欧洲外汇与离岸 VPS 重镇；北部区域则经土耳其梅尔辛跨海联网，一岛两套路由泾渭分明。',
    episodes: [
      {
        ep: '51',
        bvid: 'BV1c2421A7iB',
        title: '现代柏林墙在哪个国家？',
      },
    ],
  },
  {
    code: 'TM',
    zone: 'asia',
    tier: 'T3',
    epBadge: '#52',
    name: '土库曼斯坦',
    city: '阿什哈巴德',
    tag: '白色大理石之城全域高墙内网奇观',
    rarity: 'T3 骨灰传说 · 单一国营电信垄断封锁网',
    rttHint: '~220 ms',
    cable: '经伊朗、哈萨克斯坦及跨里海通信链路',
    note: '中亚永久中立国，国际出口由国营 Turkmentelecom 独家统管并实施全球最严苛的公网 IP 段封锁策略，莫说购买本地云主机，连普通跨境握手都堪称硬核闯关。',
    episodes: [
      {
        ep: '52',
        bvid: 'BV1CgfHYQEda',
        title: '谁是抽象界的天赋选手？',
      },
    ],
  },
  {
    code: 'TT',
    zone: 'latam',
    tier: 'T2',
    epBadge: '#53',
    name: '特立尼达和多巴哥',
    city: '西班牙港',
    tag: '串联圭亚那与东加勒比岛链的南大门',
    rarity: 'T2 小众蹲守 · 南加勒比海缆汇聚双岛',
    rttHint: '~265 ms',
    cable: 'Deep Blue One / Americas-II / ECFS / SG-SCS',
    note: '紧邻委内瑞拉海岸的加勒比双岛国，西班牙港与查瓜拉马斯汇聚通往苏里南、圭亚那及迈阿密的多条海缆，是连接加勒比环网与南美北岸的关键跳板。',
    episodes: [
      {
        ep: '53',
        bvid: 'BV1xdNt6TEP3',
        title: '搞强拆能惹多大祸？',
      },
    ],
  },
];

export function getExoticZones(
  locale: Locale = 'zh',
): Array<{ id: ExoticFilterId; label: string }> {
  if (locale !== 'en') return EXOTIC_ZONES;
  return EXOTIC_ZONES.map((zone) => ({
    id: zone.id,
    label: EXOTIC_ZONES_EN[zone.id] ?? zone.label,
  }));
}

export function getExoticTerritories(locale: Locale = 'zh'): ExoticTerritory[] {
  if (locale !== 'en') return EXOTIC_TERRITORIES;
  return EXOTIC_TERRITORIES.map((territory) => {
    const en = EXOTIC_TERRITORIES_EN[territory.code];
    if (!en) return territory;
    return {
      ...territory,
      name: en.name,
      city: en.city,
      tag: en.tag,
      rarity: en.rarity,
      cable: en.cable,
      note: en.note,
      episodes: territory.episodes.map((ep) => ({
        ...ep,
        title: en.episodes[ep.bvid] ?? ep.title,
      })),
    };
  });
}
