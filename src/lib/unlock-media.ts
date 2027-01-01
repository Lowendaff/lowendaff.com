import flagpack from '@iconify-json/flagpack/icons.json' with { type: 'json' };
import mingcute from '@iconify-json/mingcute/icons.json' with { type: 'json' };
import simpleIcons from '@iconify-json/simple-icons/icons.json' with { type: 'json' };
import arcticons from '@iconify-json/arcticons/icons.json' with { type: 'json' };

const flagIcons = flagpack.icons as Record<string, { body: string }>;
const mingcuteIcons = mingcute.icons as Record<string, { body: string }>;
const siIcons = simpleIcons.icons as Record<string, { body: string }>;
const arcIcons = arcticons.icons as Record<string, { body: string }>;

const FLAG_ALIASES: Record<string, string> = {
  uk: 'gb-ukm',
  gb: 'gb-ukm',
};

const MISSING_CELLS = new Set([
  '',
  '—',
  '–',
  '-',
  'N/A',
  'busy',
  '待填写',
  'TBD',
]);

export type UnlockVerdictTone = 'unlocked' | 'partial' | 'blocked' | 'unknown';

export interface UnlockStatusBadge {
  icon: 'check-circle-line' | 'close-circle-line' | 'question-line';
  tone: UnlockVerdictTone;
  mutedText?: boolean;
}

const UNLOCKED_STATUSES = new Set([
  '可用',
  '解锁',
  '已解锁',
  '支持',
  'yes',
  'unlocked',
]);

const PARTIAL_STATUSES = new Set([
  '仅自制内容',
  'originalsonly',
  'originals only',
  '仅网页端',
  'webonly',
  'web only',
  '仅客户端',
  'apponly',
  'app only',
  '可用（idc）',
  'unlocked (idc)',
  'yes (idc)',
  'idc',
  '只读可用',
  'read-only',
]);

const BLOCKED_MUTED_STATUSES = new Set([
  '不支持',
  '不可用',
  '未解锁',
  'no',
  'blocked',
  '无地址',
  'noaddress',
  'no address',
]);

const BLOCKED_ACTIVE_STATUSES = new Set([
  'waf 拦截',
  'waf blocked',
  'blockedwaf',
  '已封锁',
  '封锁',
]);

export function resolveUnlockStatusBadge(
  cell: string,
): UnlockStatusBadge | null {
  const trimmed = cell.trim();
  if (MISSING_CELLS.has(trimmed)) return null;
  const norm = trimmed.toLowerCase();
  if (UNLOCKED_STATUSES.has(norm) || UNLOCKED_STATUSES.has(trimmed)) {
    return { icon: 'check-circle-line', tone: 'unlocked' };
  }
  if (PARTIAL_STATUSES.has(norm) || PARTIAL_STATUSES.has(trimmed)) {
    return { icon: 'check-circle-line', tone: 'partial' };
  }
  if (BLOCKED_MUTED_STATUSES.has(norm) || BLOCKED_MUTED_STATUSES.has(trimmed)) {
    return { icon: 'close-circle-line', tone: 'blocked', mutedText: true };
  }
  if (
    BLOCKED_ACTIVE_STATUSES.has(norm) ||
    BLOCKED_ACTIVE_STATUSES.has(trimmed)
  ) {
    return { icon: 'close-circle-line', tone: 'blocked' };
  }
  return { icon: 'question-line', tone: 'unknown' };
}

export function isUnlockTable(headers: readonly string[]): boolean {
  return (
    (headers[0] === '服务' && headers.includes('区域')) ||
    (headers[0] === 'Service' && headers.includes('Region'))
  );
}

export function isMailConnectivityTable(headers: readonly string[]): boolean {
  return (
    headers.length === 2 &&
    ((headers[0] === '邮件服务商' && headers[1] === '连通状态') ||
      (headers[0] === 'Mail Provider' && headers[1] === 'Connectivity'))
  );
}

export function resolveMailStatusBadge(cell: string): UnlockStatusBadge | null {
  const trimmed = cell.trim();
  if (MISSING_CELLS.has(trimmed)) return null;
  const norm = trimmed.toLowerCase();
  if (
    trimmed.startsWith('可达') ||
    norm.startsWith('deliverable') ||
    norm.startsWith('reachable')
  ) {
    return { icon: 'check-circle-line', tone: 'unlocked' };
  }
  if (
    trimmed.startsWith('远端拒绝') ||
    norm.startsWith('rejected') ||
    norm.startsWith('remote rejected')
  ) {
    return { icon: 'question-line', tone: 'partial' };
  }
  if (
    trimmed.includes('25 端口封锁') ||
    trimmed.includes('无可用地址') ||
    norm.startsWith('blocked') ||
    norm.startsWith('no address')
  ) {
    return { icon: 'close-circle-line', tone: 'blocked', mutedText: true };
  }
  return { icon: 'question-line', tone: 'unknown' };
}

export function flagpackKey(code: string): string | null {
  const normalized = code.trim().toLowerCase();
  if (!normalized || normalized === 'unspecified') return null;
  const key = FLAG_ALIASES[normalized] ?? normalized;
  return /^[a-z0-9-]+$/.test(key) && flagIcons[key] ? key : null;
}

export function extractUnlockFlagCodes(cell: string): string[] {
  const trimmed = cell.trim();
  if (MISSING_CELLS.has(trimmed)) return [];
  const seen = new Set<string>();
  const out: string[] = [];
  for (const part of trimmed.split(/[/,、\s]+/)) {
    const upper = part.trim().toUpperCase();
    if (!/^[A-Z]{2}$/.test(upper)) continue;
    if (!flagpackKey(upper) || seen.has(upper)) continue;
    seen.add(upper);
    out.push(upper);
  }
  return out;
}

export function collectPostUnlockFlags(postData: {
  review?: {
    sections?: Array<{
      title: string;
      blocks: Array<{
        type: string;
        headers?: string[];
        rows?: string[][];
      }>;
    }>;
  };
}): string[] {
  const codes = new Set<string>();
  const sections = postData.review?.sections ?? [];
  for (const sec of sections) {
    if (sec.title !== '服务解锁测试' && sec.title !== 'Streaming & AI Unlock')
      continue;
    for (const block of sec.blocks) {
      if (block.type !== 'table' || !block.headers || !block.rows) continue;
      if (!isUnlockTable(block.headers)) continue;
      const regionIdx = block.headers.findIndex(
        (h) => h === '区域' || h === 'Region',
      );
      if (regionIdx < 0) continue;
      for (const row of block.rows) {
        const cell = row[regionIdx];
        if (typeof cell !== 'string') continue;
        for (const code of extractUnlockFlagCodes(cell)) {
          codes.add(code);
        }
      }
    }
  }
  return [...codes];
}

export interface UnlockPlatformIcon {
  viewBox: string;
  body: string;
  strokeWidth?: number;
  lightColor?: string;
  darkColor?: string;
  isFallback?: boolean;
  wide?: boolean;
}

interface RawMapping {
  pack: 'si' | 'arc' | 'mc';
  key: string;
  light?: string;
  dark?: string;
  cropBox?: string;
}

const PLATFORM_MAP: Record<string, RawMapping> = {
  // Global platforms
  netflix: { pack: 'si', key: 'netflix', light: '#E50914', dark: '#FF453A' },
  'youtube premium': {
    pack: 'si',
    key: 'youtube',
    light: '#E60000',
    dark: '#FF453A',
  },
  youtube: { pack: 'si', key: 'youtube', light: '#E60000', dark: '#FF453A' },
  'disney+': { pack: 'arc', key: 'disney', light: '#0057D9', dark: '#5CA8FF' },
  'disney plus': {
    pack: 'arc',
    key: 'disney',
    light: '#0057D9',
    dark: '#5CA8FF',
  },
  'prime video': {
    pack: 'si',
    key: 'prime',
    light: '#0086C9',
    dark: '#38BDF8',
    cropBox: '0 3 24 18',
  },
  'amazon prime video': {
    pack: 'si',
    key: 'prime',
    light: '#0086C9',
    dark: '#38BDF8',
    cropBox: '0 3 24 18',
  },
  'apple tv+': { pack: 'si', key: 'appletv' },
  'apple tv': { pack: 'si', key: 'appletv' },
  tiktok: { pack: 'si', key: 'tiktok' },
  spotify: { pack: 'si', key: 'spotify', light: '#169C46', dark: '#22C55E' },
  dazn: { pack: 'si', key: 'dazn' },
  crunchyroll: {
    pack: 'si',
    key: 'crunchyroll',
    light: '#E05A00',
    dark: '#FF8533',
  },
  twitch: { pack: 'si', key: 'twitch', light: '#7C3AED', dark: '#A78BFA' },
  'rakuten tv': {
    pack: 'si',
    key: 'rakuten',
    light: '#BF0000',
    dark: '#FF5252',
  },
  mubi: { pack: 'si', key: 'mubi', light: '#00378A', dark: '#60A5FA' },

  // Asia-Pacific platforms
  iqiyi: { pack: 'arc', key: 'iqiyi', light: '#00AA22', dark: '#22C55E' },
  'iqiyi international': {
    pack: 'arc',
    key: 'iqiyi',
    light: '#00AA22',
    dark: '#22C55E',
  },
  爱奇艺国际版: {
    pack: 'arc',
    key: 'iqiyi',
    light: '#00AA22',
    dark: '#22C55E',
  },
  bilibili: { pack: 'si', key: 'bilibili', light: '#0092C7', dark: '#38BDF8' },
  'bilibili 港澳台': {
    pack: 'si',
    key: 'bilibili',
    light: '#0092C7',
    dark: '#38BDF8',
  },
  'bilibili hk/mo/tw': {
    pack: 'si',
    key: 'bilibili',
    light: '#0092C7',
    dark: '#38BDF8',
  },
  'bahamut anime': {
    pack: 'arc',
    key: 'bahamut',
    light: '#0088A8',
    dark: '#22D3EE',
  },
  viu: { pack: 'arc', key: 'viu', light: '#C47F00', dark: '#FBBF24' },
  'mytv super': { pack: 'mc', key: 'tv-2-line' },
  'hoy tv': { pack: 'mc', key: 'tv-2-line' },
  kktv: { pack: 'mc', key: 'tv-2-line' },
  litv: { pack: 'mc', key: 'tv-2-line' },
  myvideo: { pack: 'mc', key: 'movie-2-line' },
  'line tv': { pack: 'si', key: 'line', light: '#06A847', dark: '#22C55E' },
  'friday video': { pack: 'mc', key: 'movie-2-line' },
  'catchplay+': { pack: 'mc', key: 'movie-2-line' },
  'hami video': { pack: 'mc', key: 'tv-2-line' },
  abema: { pack: 'arc', key: 'abema-tv' },
  'dmm tv': { pack: 'si', key: 'dmm' },
  tver: { pack: 'arc', key: 'tver', light: '#0080BD', dark: '#38BDF8' },
  niconico: { pack: 'si', key: 'niconico' },
  'u-next': { pack: 'arc', key: 'u-next' },
  lemino: { pack: 'mc', key: 'movie-2-line' },
  'nhk+': { pack: 'arc', key: 'nhk-plus', light: '#D9381E', dark: '#FB7185' },
  radiko: { pack: 'arc', key: 'radiko', light: '#007EC7', dark: '#38BDF8' },
  tving: { pack: 'arc', key: 'tving', light: '#E11D48', dark: '#FB7185' },
  wavve: { pack: 'mc', key: 'tv-2-line' },
  'coupang play': {
    pack: 'arc',
    key: 'coupang-play',
    light: '#006CE0',
    dark: '#60A5FA',
  },
  mewatch: { pack: 'mc', key: 'tv-2-line' },

  // Americas platforms
  max: {
    pack: 'si',
    key: 'hbomax',
    light: '#002BE7',
    dark: '#60A5FA',
    cropBox: '0 5 24 14',
  },
  'hbo max': {
    pack: 'si',
    key: 'hbomax',
    light: '#002BE7',
    dark: '#60A5FA',
    cropBox: '0 5 24 14',
  },
  hulu: {
    pack: 'si',
    key: 'hulu',
    light: '#139552',
    dark: '#2CE080',
    cropBox: '0 5 24 14',
  },
  peacock: { pack: 'arc', key: 'peacock' },
  'paramount+': {
    pack: 'si',
    key: 'paramountplus',
    light: '#0064FF',
    dark: '#5CA8FF',
  },
  'espn+': { pack: 'arc', key: 'espn', light: '#D00000', dark: '#FF5252' },
  starz: { pack: 'si', key: 'starz', cropBox: '0 5 24 14' },
  'sling tv': { pack: 'arc', key: 'sling', light: '#0072E0', dark: '#38BDF8' },
  'pluto tv': { pack: 'arc', key: 'pluto-tv' },
  crave: { pack: 'mc', key: 'movie-2-line' },
  'cbc gem': { pack: 'si', key: 'cbc', light: '#D9141A', dark: '#FF5252' },

  // Europe platforms
  'bbc iplayer': {
    pack: 'si',
    key: 'bbciplayer',
    light: '#D9267E',
    dark: '#F472B6',
  },
  itvx: { pack: 'si', key: 'itvx', cropBox: '0 5 24 14' },
  'channel 4': { pack: 'si', key: 'channel4' },
  'sky go': {
    pack: 'si',
    key: 'sky',
    light: '#0072C9',
    dark: '#38BDF8',
    cropBox: '0 4 24 16',
  },
  viaplay: { pack: 'si', key: 'viaplay', light: '#E12552', dark: '#FB7185' },
  'canal+': { pack: 'arc', key: 'mycanal' },
  'france.tv': {
    pack: 'arc',
    key: 'francetv',
    light: '#0055CC',
    dark: '#60A5FA',
  },
  molotov: { pack: 'arc', key: 'molotov', light: '#B87D00', dark: '#FACC15' },
  joyn: { pack: 'arc', key: 'joyn' },
  'rtl+': {
    pack: 'si',
    key: 'rtl',
    light: '#D9232E',
    dark: '#FB7185',
    cropBox: '0 5 24 14',
  },
  zdf: { pack: 'si', key: 'zdf', light: '#D95D0E', dark: '#FB923C' },
  raiplay: { pack: 'arc', key: 'raiplay', light: '#0047AB', dark: '#60A5FA' },
  'movistar plus+': {
    pack: 'si',
    key: 'movistar',
    light: '#008BD9',
    dark: '#38BDF8',
  },
  nlziet: { pack: 'arc', key: 'nlziet', light: '#D95600', dark: '#FB923C' },

  // Oceania platforms
  stan: { pack: 'mc', key: 'movie-2-line' },
  binge: { pack: 'mc', key: 'movie-2-line' },
  'kayo sports': { pack: 'mc', key: 'play-football-line' },
  '7plus': { pack: 'arc', key: '7plus', light: '#DC2626', dark: '#F87171' },
  '9now': { pack: 'mc', key: 'tv-2-line' },
  'abc iview': { pack: 'mc', key: 'tv-2-line' },
  'tvnz+': { pack: 'mc', key: 'tv-2-line' },
  threenow: { pack: 'mc', key: 'tv-2-line' },

  // Optional AI & community services
  chatgpt: {
    pack: 'mc',
    key: 'openai-line',
    light: '#10A37F',
    dark: '#34D399',
  },
  openai: { pack: 'mc', key: 'openai-line', light: '#10A37F', dark: '#34D399' },
  claude: { pack: 'mc', key: 'claude-line', light: '#C96442', dark: '#F59E7A' },
  gemini: {
    pack: 'mc',
    key: 'google-gemini-line',
    light: '#2563EB',
    dark: '#60A5FA',
  },
  'google gemini': {
    pack: 'mc',
    key: 'google-gemini-line',
    light: '#2563EB',
    dark: '#60A5FA',
  },
  grok: { pack: 'mc', key: 'grok-line' },
  'meta ai': {
    pack: 'si',
    key: 'meta',
    light: '#0064E0',
    dark: '#60A5FA',
  },
  'google search': {
    pack: 'si',
    key: 'google',
    light: '#2563EB',
    dark: '#60A5FA',
  },
  wikipedia: { pack: 'si', key: 'wikipedia' },
  copilot: { pack: 'mc', key: 'copilot-line' },
  steam: { pack: 'si', key: 'steam' },
  reddit: { pack: 'si', key: 'reddit', light: '#E03D00', dark: '#FB7138' },
  instagram: {
    pack: 'si',
    key: 'instagram',
    light: '#D62976',
    dark: '#F472B6',
  },

  // Outbound Port-25 Mail Providers (8 legacy + Mail.ru & GMX)
  gmail: { pack: 'si', key: 'gmail', light: '#D93025', dark: '#F87171' },
  outlook: {
    pack: 'arc',
    key: 'microsoft-outlook',
    light: '#0078D4',
    dark: '#60A5FA',
  },
  yahoo: {
    pack: 'arc',
    key: 'yahoo-mail',
    light: '#6001D2',
    dark: '#A78BFA',
  },
  'yahoo mail': {
    pack: 'arc',
    key: 'yahoo-mail',
    light: '#6001D2',
    dark: '#A78BFA',
  },
  icloud: { pack: 'si', key: 'icloud', light: '#1D74F5', dark: '#60A5FA' },
  'icloud mail': {
    pack: 'si',
    key: 'icloud',
    light: '#1D74F5',
    dark: '#60A5FA',
  },
  'proton mail': {
    pack: 'si',
    key: 'protonmail',
    light: '#6D4AFF',
    dark: '#A78BFA',
  },
  proton: {
    pack: 'si',
    key: 'protonmail',
    light: '#6D4AFF',
    dark: '#A78BFA',
  },
  fastmail: {
    pack: 'arc',
    key: 'fastmail',
    light: '#0060B9',
    dark: '#60A5FA',
  },
  'qq mail': { pack: 'si', key: 'qq', light: '#0EA5E9', dark: '#38BDF8' },
  qq: { pack: 'si', key: 'qq', light: '#0EA5E9', dark: '#38BDF8' },
  '163 mail': {
    pack: 'arc',
    key: 'netease-mail',
    light: '#D42A1E',
    dark: '#F87171',
  },
  '163': {
    pack: 'arc',
    key: 'netease-mail',
    light: '#D42A1E',
    dark: '#F87171',
  },
  'mail.ru': {
    pack: 'si',
    key: 'maildotru',
    light: '#005FF9',
    dark: '#60A5FA',
  },
  gmx: { pack: 'si', key: 'gmx', light: '#1C449B', dark: '#60A5FA' },
  'gmx mail': { pack: 'si', key: 'gmx', light: '#1C449B', dark: '#60A5FA' },
};

export function resolveUnlockPlatformIcon(
  serviceName: string,
  fallbackMcKey = 'tv-2-line',
): UnlockPlatformIcon {
  const norm = serviceName.trim().toLowerCase().replace(/\s+/g, ' ');
  const entry = PLATFORM_MAP[norm];
  if (entry?.pack === 'si' && siIcons[entry.key]) {
    return {
      viewBox:
        entry.cropBox ??
        `0 0 ${simpleIcons.width ?? 24} ${simpleIcons.height ?? 24}`,
      body: siIcons[entry.key]!.body,
      lightColor: entry.light,
      darkColor: entry.dark,
      wide: Boolean(entry.cropBox),
    };
  }
  if (entry?.pack === 'arc' && arcIcons[entry.key]) {
    return {
      viewBox: `0 0 ${arcticons.width ?? 48} ${arcticons.height ?? 48}`,
      body: arcIcons[entry.key]!.body,
      strokeWidth: 3.1,
      lightColor: entry.light,
      darkColor: entry.dark,
    };
  }
  const mcKey =
    entry?.pack === 'mc' && mingcuteIcons[entry.key]
      ? entry.key
      : mingcuteIcons[fallbackMcKey]
        ? fallbackMcKey
        : 'tv-2-line';
  return {
    viewBox: `0 0 ${mingcute.width ?? 24} ${mingcute.height ?? 24}`,
    body: mingcuteIcons[mcKey]!.body,
    lightColor: entry?.light,
    darkColor: entry?.dark,
    isFallback: !entry,
  };
}
