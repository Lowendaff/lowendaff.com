export interface SortablePostFields {
  id?: string;
  vendor?: string;
  pinned?: boolean;
  publishedAt: string;
  updatedAt?: string;
  testedAt?: string;
}

export function normalizeVendorKey(vendor?: string): string {
  return (vendor ?? '').trim().toLowerCase();
}

const TIMESTAMP_RE =
  /^(\d{4})-(\d{2})-(\d{2})(?:[T\s]+(\d{1,2}):(\d{2})(?::(\d{2}))?\s*([A-Za-z+-][A-Za-z0-9:+-]*)?)?$/;

function resolveTzOffsetMinutes(rawTz: string | undefined): number {
  if (!rawTz) return 8 * 60;
  const upper = rawTz.trim().toUpperCase();
  if (upper === 'CST' || upper === 'UTC+8' || upper === 'GMT+8') return 8 * 60;
  if (upper === 'Z' || upper === 'UTC' || upper === 'GMT') return 0;
  const offsetMatch = upper.match(/^([+-])(\d{2}):?(\d{2})$/);
  if (offsetMatch) {
    const sign = offsetMatch[1] === '-' ? -1 : 1;
    return sign * (Number(offsetMatch[2]) * 60 + Number(offsetMatch[3]));
  }
  return 8 * 60;
}

export function parseReviewTimestampMs(
  testedAt?: string,
  publishedAt?: string,
): number {
  const source = testedAt?.trim() || publishedAt?.trim() || '';
  const match = source.match(TIMESTAMP_RE);
  if (match) {
    const year = Number(match[1]);
    const month = Number(match[2]) - 1;
    const day = Number(match[3]);
    const hour = match[4] !== undefined ? Number(match[4]) : 0;
    const minute = match[5] !== undefined ? Number(match[5]) : 0;
    const second = match[6] !== undefined ? Number(match[6]) : 0;
    const offsetMin = resolveTzOffsetMinutes(match[7]);
    return (
      Date.UTC(year, month, day, hour, minute, second) - offsetMin * 60 * 1000
    );
  }
  if (publishedAt) {
    const fallback = Date.parse(`${publishedAt}T00:00:00+08:00`);
    if (Number.isFinite(fallback)) return fallback;
  }
  return 0;
}

export function comparePostOrder(
  a: SortablePostFields,
  b: SortablePostFields,
  options: { honorPinned?: boolean } = {},
): number {
  const { honorPinned = true } = options;
  if (honorPinned) {
    const pinDiff = Number(Boolean(b.pinned)) - Number(Boolean(a.pinned));
    if (pinDiff !== 0) return pinDiff;
  }
  const pubDiff = b.publishedAt.localeCompare(a.publishedAt);
  if (pubDiff !== 0) return pubDiff;
  const timeDiff =
    parseReviewTimestampMs(b.testedAt, b.publishedAt) -
    parseReviewTimestampMs(a.testedAt, a.publishedAt);
  if (timeDiff !== 0) return timeDiff;
  const updDiff = (b.updatedAt ?? '').localeCompare(a.updatedAt ?? '');
  if (updDiff !== 0) return updDiff;
  return (a.id ?? '').localeCompare(b.id ?? '');
}

export interface RankedPostEntry<T> {
  item: T;
  chronoRank: number;
  pinCandidate: boolean;
  activePinned: boolean;
}

/**
 * Deterministic build-time ordering: computes each item's pure chronological
 * rank (`0..N-1`), promotes at most 1 `pinned` item per vendor (the newest one)
 * to the top, and leaves any remaining `pinned` candidates of the same vendor
 * in their natural chronological slots (`pinCandidate: true, activePinned: false`).
 */
export function rankPostsWithVendorPinCap<T extends SortablePostFields>(
  items: readonly T[],
  options: { honorPinned?: boolean } = {},
): RankedPostEntry<T>[] {
  const { honorPinned = true } = options;
  const chrono = [...items].sort((a, b) =>
    comparePostOrder(a, b, { honorPinned: false }),
  );
  if (!honorPinned) {
    return chrono.map((item, chronoRank) => ({
      item,
      chronoRank,
      pinCandidate: Boolean(item.pinned),
      activePinned: false,
    }));
  }

  const seenPinnedVendors = new Set<string>();
  const leadingPinned: RankedPostEntry<T>[] = [];
  const rest: RankedPostEntry<T>[] = [];

  chrono.forEach((item, chronoRank) => {
    const pinCandidate = Boolean(item.pinned);
    if (pinCandidate) {
      const vendorKey = normalizeVendorKey(item.vendor);
      if (!vendorKey || !seenPinnedVendors.has(vendorKey)) {
        if (vendorKey) seenPinnedVendors.add(vendorKey);
        leadingPinned.push({
          item,
          chronoRank,
          pinCandidate: true,
          activePinned: true,
        });
        return;
      }
    }
    rest.push({
      item,
      chronoRank,
      pinCandidate,
      activePinned: false,
    });
  });

  return [...leadingPinned, ...rest];
}

export interface RandomPinnedInput {
  pinCandidate?: boolean;
  pinned?: boolean;
  vendor?: string;
  chronoRank?: number;
}

/**
 * Scheme A (one draw per page load):
 * 1. Group all `pinCandidate` items by normalized vendor and pick 1 uniform
 *    random winner per vendor;
 * 2. Uniformly shuffle all winning pinned items at the top;
 * 3. Place all remaining items (including non-selected `pinCandidate` posts of
 *    those vendors) in ascending `chronoRank` order with `activePinned: false`.
 */
export function resolveRandomPinnedOrder<T extends RandomPinnedInput>(
  items: readonly T[],
  random: () => number = Math.random,
): Array<{ item: T; activePinned: boolean }> {
  const isCandidate = (x: T) =>
    typeof x.pinCandidate === 'boolean' ? x.pinCandidate : Boolean(x.pinned);

  const groups = new Map<string, T[]>();
  let anonSeq = 0;
  for (const item of items) {
    if (!isCandidate(item)) continue;
    const vKey = normalizeVendorKey(item.vendor);
    const groupKey = vKey || `__anon_${anonSeq++}`;
    const list = groups.get(groupKey);
    if (list) list.push(item);
    else groups.set(groupKey, [item]);
  }

  const winners = new Set<T>();
  const winnerList: T[] = [];
  for (const candidates of groups.values()) {
    const picked = candidates[Math.floor(random() * candidates.length)];
    winners.add(picked);
    winnerList.push(picked);
  }

  for (let i = winnerList.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [winnerList[i], winnerList[j]] = [winnerList[j], winnerList[i]];
  }

  const rest = items
    .map((item, idx) => ({ item, idx }))
    .filter(({ item }) => !winners.has(item))
    .sort((a, b) => (a.item.chronoRank ?? a.idx) - (b.item.chronoRank ?? b.idx))
    .map(({ item }) => item);

  return [
    ...winnerList.map((item) => ({ item, activePinned: true })),
    ...rest.map((item) => ({ item, activePinned: false })),
  ];
}

/**
 * Convenience wrapper returning the reordered items array after per-vendor
 * 1-of-N random draw + inter-vendor shuffle + chronological fallback.
 */
export function shufflePinnedItems<T extends RandomPinnedInput>(
  items: readonly T[],
  random: () => number = Math.random,
): T[] {
  return resolveRandomPinnedOrder(items, random).map(({ item }) => item);
}
