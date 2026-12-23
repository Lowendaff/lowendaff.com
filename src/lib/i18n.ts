export const locales = ['zh', 'en'] as const;
export type Locale = (typeof locales)[number];

export const DEFAULT_LOCALE: Locale = 'zh';
export const LOCALE_STORAGE_KEY = 'lowendaff-locale';

export const HTML_LANG: Record<Locale, string> = {
  zh: 'zh-CN',
  en: 'en',
};

export const OG_LOCALE: Record<Locale, string> = {
  zh: 'zh_CN',
  en: 'en_US',
};

export const HREFLANG_CODE: Record<Locale, string> = {
  zh: 'zh-Hans',
  en: 'en',
};

const VENDOR_EN_NAMES: Record<string, string> = {
  物语云: 'WuyuIDC',
  弘速云: 'Hosuyun',
  筋斗云: 'Nimbus',
  筋斗雲: 'Nimbus',
};

/**
 * Chinese-only community nicknames for providers (e.g. Gomami -> 狗妈, DMIT -> 大妈).
 * Strictly isolated to `locale === 'zh'`; never translated or emitted on `/en/`.
 */
const VENDOR_ZH_ALIASES: Record<string, readonly string[]> = {
  gomami: ['狗妈'],
  dmit: ['大妈'],
};

export function vendorDisplayName(
  vendor: string,
  locale: Locale = 'zh',
): string {
  if (locale === 'en') {
    return VENDOR_EN_NAMES[vendor] ?? vendor;
  }
  return vendor;
}

export function vendorZhAliases(
  vendor: string | undefined,
  locale: Locale = 'zh',
): readonly string[] {
  if (locale !== 'zh' || !vendor) return [];
  return VENDOR_ZH_ALIASES[vendor.trim().toLowerCase()] ?? [];
}

const zhRegions = new Intl.DisplayNames(['zh-CN'], { type: 'region' });
const enRegions = new Intl.DisplayNames(['en'], { type: 'region' });

const EN_REGION_OVERRIDES: Record<string, string> = {
  HK: 'Hong Kong',
  MO: 'Macau',
  TW: 'Taiwan',
  GB: 'United Kingdom',
  UK: 'United Kingdom',
  US: 'United States',
};

export function regionDisplayName(
  code: string | undefined,
  locale: Locale = 'zh',
): string {
  if (!code || code === 'unspecified') {
    return locale === 'en' ? 'Cross-border / Unspecified' : '跨境 / 未标注';
  }
  const upper = code.trim().toUpperCase();
  if (locale === 'en') {
    return EN_REGION_OVERRIDES[upper] ?? enRegions.of(upper) ?? upper;
  }
  return zhRegions.of(upper) || upper;
}

export function localeFromPathname(pathname: string): Locale {
  return pathname === '/en' || pathname.startsWith('/en/') ? 'en' : 'zh';
}

/** Prefix a non-review site path with `/en` when `locale === 'en'`. */
export function localePath(path: string, locale: Locale = 'zh'): string {
  if (!path.startsWith('/')) return path;
  const hashIndex = path.indexOf('#');
  const hash = hashIndex >= 0 ? path.slice(hashIndex) : '';
  const withoutHash = hashIndex >= 0 ? path.slice(0, hashIndex) : path;
  const queryIndex = withoutHash.indexOf('?');
  const query = queryIndex >= 0 ? withoutHash.slice(queryIndex) : '';
  const rawPathname =
    queryIndex >= 0 ? withoutHash.slice(0, queryIndex) : withoutHash;

  const stripped =
    rawPathname === '/en' || rawPathname === '/en/'
      ? '/'
      : rawPathname.startsWith('/en/')
        ? rawPathname.slice(3)
        : rawPathname;

  const targetPathname =
    locale === 'en' ? (stripped === '/' ? '/en/' : `/en${stripped}`) : stripped;

  return `${targetPathname}${query}${hash}`;
}

/**
 * Default counterpart path for static/hub pages when an explicit `alternatePath`
 * (such as localized review permalinks) is not passed.
 */
export function defaultAlternatePath(
  pathname: string,
  currentLocale: Locale,
): string {
  return localePath(pathname, currentLocale === 'en' ? 'zh' : 'en');
}

export const SITE_DESCRIPTIONS: Record<Locale, string> = {
  zh: '全球 VPS 与独立服务器测试记录，涵盖硬件性能、三网回程、BGP 与服务解锁，提供测试条件和原始数据供读者核对。',
  en: 'Independent global VPS and dedicated server benchmarks covering CPU, storage, %st/%si contention, BGP topology, streaming unlock, and China tri-carrier return routes with reproducible raw data.',
};

const UI_DICTIONARY = {
  zh: {
    skipToMain: '跳到正文',
    brandTagline: '全球服务器测评记录',
    brandAria: 'LowEndAFF 首页',
    primaryNavAria: '主导航',
    mobileMenuOpen: '打开菜单',
    mobileMenuAria: '网站导航菜单',
    mobileMenuTitle: '导航菜单',
    mobileMenuClose: '关闭菜单',
    navHome: '首页',
    navTopics: 'VPS 专题',
    navExotic: '奇葩小国',
    navMap: '测评地图',
    navTags: '标签云',
    navIp: 'IP 质量检测',
    navProbe: '拨测',
    navAds: '广告',
    langSwitchLabel: '语言切换',
    langCurrent: '简中',
    langZh: '简体中文',
    langEn: 'English',
    themeGroupLabel: '颜色主题',
    themeAuto: '自动',
    themeLight: '浅色',
    themeDark: '深色',
    themeAutoAria: '跟随系统外观',
    themeLightAria: '浅色模式',
    themeDarkAria: '深色模式',
    footerLicensePrefix: '全部测评图文遵循 ',
    footerLicenseName: '知识共享 署名 4.0 国际许可协议 (CC BY 4.0)',
    footerAdvertise: '广告合作',
    footerRss: 'RSS 订阅',
    footerLlms: 'AI 索引',
    adBadge: '广告',
    featuredPartnersAria: '精选合作伙伴',
    friendLinksAria: '友情链接',
    friendLinksHeading: '友情链接',
    searchButtonLabel: '搜索',
    searchButtonAria: '搜索测评标题或商家（⌘K 或 /）',
    searchDialogAria: '搜索测评标题或商家',
    searchPlaceholder: '搜索商家、地区、型号或俗称（如大妈、狗妈）…',
    searchClearAria: '清空搜索词',
    searchCloseAria: '关闭搜索',
    searchRecentHeading: '最新测试记录',
    searchMatchesHeading: '匹配标题',
    searchEmpty: '没有找到匹配的测评文章',
    searchNoRecords: '暂无测试记录',
    searchLoadError: '搜索列表加载失败，请重试',
    searchRetry: '重试',
    searchHintNavigate: '切换',
    searchHintOpen: '跳转',
    searchHintClose: '关闭',
  },
  en: {
    skipToMain: 'Skip to main content',
    brandTagline: 'Global Server Benchmarks',
    brandAria: 'LowEndAFF Home',
    primaryNavAria: 'Primary navigation',
    mobileMenuOpen: 'Open menu',
    mobileMenuAria: 'Site navigation menu',
    mobileMenuTitle: 'Navigation',
    mobileMenuClose: 'Close menu',
    navHome: 'Home',
    navTopics: 'Topics',
    navExotic: 'Exotic Atlas',
    navMap: 'Globe Map',
    navTags: 'Tag Cloud',
    navIp: 'IP Quality',
    navProbe: 'Probe',
    navAds: 'Advertise',
    langSwitchLabel: 'Language',
    langCurrent: 'EN',
    langZh: '简体中文',
    langEn: 'English',
    themeGroupLabel: 'Color theme',
    themeAuto: 'Auto',
    themeLight: 'Light',
    themeDark: 'Dark',
    themeAutoAria: 'Follow system appearance',
    themeLightAria: 'Light theme',
    themeDarkAria: 'Dark theme',
    footerLicensePrefix: 'All benchmark notes are licensed under ',
    footerLicenseName: 'Creative Commons Attribution 4.0 (CC BY 4.0)',
    footerAdvertise: 'Advertise',
    footerRss: 'RSS Feed',
    footerLlms: 'AI Index',
    adBadge: 'Ad',
    featuredPartnersAria: 'Featured Partners',
    friendLinksAria: 'Partner Blogs',
    friendLinksHeading: 'Partner Blogs',
    searchButtonLabel: 'Search',
    searchButtonAria: 'Search benchmark titles (⌘K or /)',
    searchDialogAria: 'Search benchmark titles',
    searchPlaceholder: 'Search titles or flag emoji…',
    searchClearAria: 'Clear search query',
    searchCloseAria: 'Close search',
    searchRecentHeading: 'Recent Benchmarks',
    searchMatchesHeading: 'Matching Titles',
    searchEmpty: 'No articles match this title query',
    searchNoRecords: 'No benchmark records yet',
    searchLoadError: 'Failed to load search list. Please retry.',
    searchRetry: 'Retry',
    searchHintNavigate: 'Navigate',
    searchHintOpen: 'Open',
    searchHintClose: 'Close',
  },
} as const;

export function ui(locale: Locale = 'zh') {
  return UI_DICTIONARY[locale];
}
