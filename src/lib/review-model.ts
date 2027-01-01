import type { CollectionEntry } from 'astro:content';
import type { Locale } from './i18n.ts';

export type Review = NonNullable<CollectionEntry<'posts'>['data']['review']>;

export interface ReviewBlock {
  type: string;
  line: number;
  id?: string;
  level?: number;
  text?: string;
  language?: string;
  html?: string;
  src?: string;
  alt?: string;
  asset?: {
    local: string | null;
    provenance: string;
    width?: number;
    height?: number;
  };
  headings?: string[];
  headers?: string[];
  rows?: string[][];
  links?: Record<string, { href: string; sponsored?: boolean }>;
}
export interface ReviewSection {
  id: string;
  title: string;
  blocks: ReviewBlock[];
}
export interface ReviewPanel {
  id: string;
  label: string;
  sections: ReviewSection[];
  route?: 'return' | 'return-tcp' | 'outbound';
}

export const reviewNavigation = [
  { id: 'purchase', label: '套餐与购买' },
  { id: 'hardware', label: '配置与性能' },
  { id: 'unlock', label: '服务解锁' },
  { id: 'speed', label: '网络检测' },
  { id: 'routing', label: '路由追踪' },
];

export const reviewNavigationEn = [
  { id: 'purchase', label: 'Plans & Verdict' },
  { id: 'hardware', label: 'Hardware & CPU' },
  { id: 'unlock', label: 'Streaming & AI' },
  { id: 'speed', label: 'Network Speed' },
  { id: 'routing', label: 'Route Tracing' },
];

export function getReviewNavigation(locale: Locale = 'zh') {
  return locale === 'en' ? reviewNavigationEn : reviewNavigation;
}

export function reviewModel(review: Review, locale: Locale = 'zh') {
  const isEn = locale === 'en';
  const key = review.id;
  const section = (title: string): ReviewSection => {
    const match = review.sections.find((s) => s.title === title);
    return match ?? { id: `${key}-absent`, title, blocks: [] };
  };

  const titles = isEn
    ? {
        buy: 'Plans & Pricing',
        verdict: 'Verdict',
        system: 'System Info',
        cpu: 'CPU Benchmark',
        disk: 'Disk Benchmark',
        network: 'Network Info',
        bgp: 'BGP Visibility',
        ipQuality: 'IP Reputation',
        unlock: 'Streaming & AI Unlock',
        regional: 'Regional Bandwidth',
        tcping: 'TCP Latency',
        returnRoute: 'ICMP Return Routes',
        returnTcp: 'TCP Large-Packet Return Routes',
        outbound: 'Outbound Routes',
      }
    : {
        buy: '买',
        verdict: '评',
        system: '系统信息',
        cpu: 'CPU 性能测试',
        disk: '磁盘性能测试',
        network: '网络信息',
        bgp: 'BGP 透视',
        ipQuality: 'IP 质量检测',
        unlock: '服务解锁测试',
        regional: '网络带宽测试',
        tcping: 'TCP 延迟测试',
        returnRoute: '路由追踪',
        returnTcp: 'TCP 大包回程路由',
        outbound: '去程路由追踪',
      };

  const hardware: ReviewPanel[] = [
    {
      id: 'system',
      label: isEn ? 'System' : '系统',
      sections: [section(titles.system)],
    },
    { id: 'cpu', label: 'CPU', sections: [section(titles.cpu)] },
    {
      id: 'disk',
      label: isEn ? 'Storage' : '磁盘',
      sections: [section(titles.disk)],
    },
    {
      id: 'network',
      label: isEn ? 'Network & BGP' : '网络与 IP',
      sections: [section(titles.network), section(titles.bgp)],
    },
    {
      id: 'ip-quality',
      label: isEn ? 'IP Reputation' : 'IP 质量',
      sections: [section(titles.ipQuality)],
    },
  ];

  const unlockSection = section(titles.unlock);
  const unlock: ReviewPanel[] = [];
  const unlockLabels: Record<string, string> = isEn
    ? {
        AIGC: 'AI Services',
        'AI Services': 'AI Services',
        'Search & Community': 'Search & Community',
        Multination: 'Global',
        'North America': 'North America',
        SouthEastAsia: 'Southeast Asia',
      }
    : {
        AIGC: 'AI 服务',
        'AI 服务': 'AI 服务',
        搜索与社区: '搜索与社区',
        Multination: '国际平台',
        'North America': '北美平台',
        SouthEastAsia: '东南亚平台',
      };

  for (const block of unlockSection.blocks) {
    if (block.type !== 'table' && block.type !== 'code') continue;
    const category = block.headings?.at(-1) || (isEn ? 'Other' : '其他');
    const ip = block.headings?.[0] || 'IPv4';
    let panel = unlock.find((p) => p.id === category);
    if (!panel) {
      panel = {
        id: category,
        label: unlockLabels[category] || category,
        sections: [],
      };
      unlock.push(panel);
    }
    panel.sections.push({
      id: `${key}-unlock-${panel.sections.length}-${unlock.indexOf(panel)}`,
      title: `${ip} · ${category}`,
      blocks: [block],
    });
  }

  const speed: ReviewPanel[] = [
    {
      id: 'cloudflare',
      label: 'Cloudflare',
      sections: [section('Cloudflare Speedtest')],
    },
    {
      id: 'apple',
      label: 'Apple CDN',
      sections: [section('Apple CDN Speedtest')],
    },
    {
      id: 'regional',
      label: isEn ? 'Regional Bandwidth' : '地区节点',
      sections: [section(titles.regional)],
    },
    {
      id: 'tcping',
      label: isEn ? 'TCP Latency' : 'TCP 延迟',
      sections: [section(titles.tcping)],
    },
  ];

  const returnRouteSec = section(titles.returnRoute);
  const hasChinaReturnTargets = returnRouteSec.blocks.some(
    (b) =>
      b.headings?.[0] === '中国境内目标' ||
      b.headings?.[0] === 'Mainland China Targets' ||
      (b.type === 'heading' &&
        b.level === 3 &&
        (b.text === '中国境内目标' || b.text === 'Mainland China Targets')),
  );

  const routing: ReviewPanel[] = [
    {
      id: 'return',
      label: hasChinaReturnTargets
        ? isEn
          ? 'ICMP Return Routes'
          : '回程路由'
        : isEn
          ? 'Public & Global Routes'
          : '公共服务与国际路由',
      sections: [returnRouteSec],
      route: 'return',
    },
    {
      id: 'return-tcp',
      label: isEn ? 'TCP Large-Packet Return' : 'TCP 大包回程路由',
      sections: [section(titles.returnTcp)],
      route: 'return-tcp',
    },
    {
      id: 'outbound',
      label: isEn ? 'Outbound Routes' : '去程路由',
      sections: [section(titles.outbound)],
      route: 'outbound',
    },
  ];

  const present = (panels: ReviewPanel[]) =>
    panels
      .map((panel) => ({
        ...panel,
        sections: panel.sections.filter((s) =>
          s.blocks.some((b) => b.type !== 'heading'),
        ),
      }))
      .filter((panel) => panel.sections.length > 0);
  const groups = [hardware, unlock, speed, routing].map(present);
  const navBase = getReviewNavigation(locale);
  const navigation = navBase.filter((item, index) => {
    if (index === 0)
      return [titles.buy, titles.verdict].some(
        (title) => section(title).blocks.length > 0,
      );
    if (item.id === 'unlock')
      return section(titles.unlock).blocks.some((b) => b.type !== 'heading');
    return groups[index - 1].length > 0;
  });

  return {
    review,
    section,
    titles,
    hardware: groups[0],
    unlock: groups[1],
    speed: groups[2],
    routing: groups[3],
    navigation,
  };
}
