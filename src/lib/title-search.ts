import { stripLeadingFlags } from './title-clean.ts';

export interface TitleSearchItem {
  title: string;
  href: string;
  external: boolean;
  country: string;
  flag: string | null;
  typeLabel: string;
  date: string;
  keywords?: readonly string[];
}

export interface TitleSegment {
  text: string;
  match: boolean;
}

export interface ParsedSearchQuery {
  tokens: string[];
  countries: string[];
  active: boolean;
}

const FLAG_PAIR_RE = /\p{Regional_Indicator}{2}/gu;
const GB_SUBDIVISION_FLAG_RE =
  /\u{1F3F4}\u{E0067}\u{E0062}[\u{E0061}-\u{E007A}\u{E0030}-\u{E0039}]+\u{E007F}/gu;

export function normalizeCountryCode(raw?: string): string {
  const upper = (raw ?? '').trim().toUpperCase();
  if (!upper || upper === 'UNSPECIFIED') return '';
  if (upper === 'UK') return 'GB';
  return /^[A-Z]{2}$/.test(upper) ? upper : '';
}

export function decodeFlagEmoji(pair: string): string | null {
  const points = [...pair].map((ch) => ch.codePointAt(0) ?? 0);
  if (
    points.length !== 2 ||
    points.some((cp) => cp < 0x1f1e6 || cp > 0x1f1ff)
  ) {
    return null;
  }
  const code = String.fromCharCode(points[0] - 0x1f1a5, points[1] - 0x1f1a5);
  return normalizeCountryCode(code) || null;
}

export function cleanSearchTitle(raw: string): string {
  return stripLeadingFlags(raw).replace('（CN2）', 'CN2').trim();
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export function parseSearchQuery(rawQuery: string): ParsedSearchQuery {
  const countrySet = new Set<string>();

  let remainder = rawQuery.replace(GB_SUBDIVISION_FLAG_RE, () => {
    countrySet.add('GB');
    return ' ';
  });

  remainder = remainder.replace(FLAG_PAIR_RE, (pair) => {
    const code = decodeFlagEmoji(pair);
    if (code) countrySet.add(code);
    return ' ';
  });

  remainder = remainder.replace(/[\uFE0E\uFE0F]/g, '');

  const seenTokens = new Set<string>();
  const tokens: string[] = [];
  for (const part of remainder.trim().split(/\s+/u)) {
    if (!part) continue;
    const key = part.toLowerCase();
    if (seenTokens.has(key)) continue;
    seenTokens.add(key);
    tokens.push(part);
  }

  const countries = [...countrySet];
  return {
    tokens,
    countries,
    active: tokens.length > 0 || countries.length > 0,
  };
}

export function tokenizeQuery(rawQuery: string): string[] {
  return parseSearchQuery(rawQuery).tokens;
}

export function searchTitleItems(
  items: readonly TitleSearchItem[],
  rawQuery: string,
  options: { emptyLimit?: number; matchLimit?: number } = {},
): TitleSearchItem[] {
  const { emptyLimit = 8, matchLimit = 30 } = options;
  const { tokens, countries, active } = parseSearchQuery(rawQuery);
  if (!active) {
    return items.slice(0, emptyLimit);
  }

  const lowerTokens = tokens.map((token) => token.toLowerCase());
  const phrase = lowerTokens.join(' ');
  const scored: Array<{
    item: TitleSearchItem;
    startsWithPhrase: number;
    includesPhrase: number;
    startsWithFirst: number;
    firstIndex: number;
    chronoIndex: number;
  }> = [];

  items.forEach((item, chronoIndex) => {
    if (countries.length > 0) {
      const itemCountry = normalizeCountryCode(item.country);
      if (!itemCountry || !countries.includes(itemCountry)) return;
    }
    const lowerTitle = item.title.toLowerCase();
    const lowerKeywords = (item.keywords ?? []).map((kw) => kw.toLowerCase());
    if (
      !lowerTokens.every(
        (token) =>
          lowerTitle.includes(token) ||
          lowerKeywords.some((kw) => kw.includes(token)),
      )
    ) {
      return;
    }

    const hasText = lowerTokens.length > 0;
    const rawFirstIndex = hasText ? lowerTitle.indexOf(lowerTokens[0]) : 0;
    scored.push({
      item,
      startsWithPhrase: hasText && lowerTitle.startsWith(phrase) ? 0 : 1,
      includesPhrase: hasText && lowerTitle.includes(phrase) ? 0 : 1,
      startsWithFirst: hasText && lowerTitle.startsWith(lowerTokens[0]) ? 0 : 1,
      firstIndex: rawFirstIndex >= 0 ? rawFirstIndex : Number.MAX_SAFE_INTEGER,
      chronoIndex,
    });
  });

  scored.sort(
    (a, b) =>
      a.startsWithPhrase - b.startsWithPhrase ||
      a.includesPhrase - b.includesPhrase ||
      a.startsWithFirst - b.startsWithFirst ||
      a.firstIndex - b.firstIndex ||
      a.chronoIndex - b.chronoIndex,
  );

  return scored.slice(0, matchLimit).map((entry) => entry.item);
}

export function segmentTitleHighlights(
  title: string,
  rawQuery: string,
): TitleSegment[] {
  if (!title) return [];
  const tokens = tokenizeQuery(rawQuery);
  if (tokens.length === 0) return [{ text: title, match: false }];

  const ordered = [...tokens].sort((a, b) => b.length - a.length);
  const pattern = new RegExp(ordered.map(escapeRegExp).join('|'), 'gi');
  const intervals: Array<[number, number]> = [];

  for (const hit of title.matchAll(pattern)) {
    const matchText = hit[0];
    const start = hit.index ?? -1;
    if (start < 0 || matchText.length === 0) continue;
    intervals.push([start, start + matchText.length]);
  }

  if (intervals.length === 0) return [{ text: title, match: false }];

  intervals.sort((a, b) => a[0] - b[0] || b[1] - a[1]);
  const merged: Array<[number, number]> = [intervals[0]];
  for (let i = 1; i < intervals.length; i++) {
    const prev = merged[merged.length - 1];
    const cur = intervals[i];
    if (cur[0] <= prev[1]) {
      prev[1] = Math.max(prev[1], cur[1]);
    } else {
      merged.push([cur[0], cur[1]]);
    }
  }

  const segments: TitleSegment[] = [];
  let cursor = 0;
  for (const [start, end] of merged) {
    if (start > cursor) {
      segments.push({ text: title.slice(cursor, start), match: false });
    }
    segments.push({ text: title.slice(start, end), match: true });
    cursor = end;
  }
  if (cursor < title.length) {
    segments.push({ text: title.slice(cursor), match: false });
  }
  return segments;
}
