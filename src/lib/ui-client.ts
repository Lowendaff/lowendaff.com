import { resolveRandomPinnedOrder } from './post-sort.ts';

/** Safely decode a URL hash fragment without throwing URIError on malformed percent sequences. */
export function safeDecodeHash(raw = window.location.hash): string {
  const trimmed = raw.startsWith('#') ? raw.slice(1) : raw;
  if (!trimmed) return '';
  try {
    return decodeURIComponent(trimmed);
  } catch {
    return '';
  }
}

/** Check whether dark appearance is currently active (explicit user choice or system preference). */
export function isDarkActive(): boolean {
  const explicit = document.documentElement.dataset.theme;
  if (explicit === 'dark') return true;
  if (explicit === 'light') return false;
  return window.matchMedia('(prefers-color-scheme: dark)').matches;
}

type ThemeSubscriber = (dark: boolean) => void;
let themeSubscribers: Set<ThemeSubscriber> | undefined;

/** Subscribe to theme or system color-scheme changes using a single shared page observer. */
export function onThemeChange(
  callback: ThemeSubscriber,
  signal?: AbortSignal,
): () => void {
  if (!themeSubscribers) {
    themeSubscribers = new Set();
    const notify = () => {
      const dark = isDarkActive();
      themeSubscribers?.forEach((fn) => fn(dark));
    };
    new MutationObserver(notify).observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['data-theme', 'data-appearance'],
    });
    window
      .matchMedia('(prefers-color-scheme: dark)')
      .addEventListener('change', notify);
  }
  themeSubscribers.add(callback);
  const unsubscribe = () => {
    themeSubscribers?.delete(callback);
  };
  signal?.addEventListener('abort', unsubscribe, { once: true });
  return unsubscribe;
}

/** Bind ArrowLeft / ArrowRight / Home / End roving keyboard navigation across a group of buttons. */
export function bindRovingTabs<T extends HTMLElement>(
  buttons: T[],
  onSelect: (index: number, button: T) => void,
  options?: {
    preventScroll?: boolean;
    twoItemToggle?: boolean;
    signal?: AbortSignal;
  },
) {
  if (!buttons.length) return;
  buttons.forEach((button, index) => {
    button.addEventListener(
      'keydown',
      (event) => {
        const len = buttons.length;
        let next = -1;
        if (event.key === 'Home') next = 0;
        else if (event.key === 'End') next = len - 1;
        else if (event.key === 'ArrowRight' || event.key === 'ArrowLeft') {
          if (options?.twoItemToggle && len === 2) {
            next = 1 - index;
          } else {
            next = (index + (event.key === 'ArrowRight' ? 1 : -1) + len) % len;
          }
        }
        if (next < 0) return;
        event.preventDefault();
        onSelect(next, buttons[next]);
        buttons[next].focus(
          options?.preventScroll ? { preventScroll: true } : undefined,
        );
      },
      options?.signal ? { signal: options.signal } : undefined,
    );
  });
}

/** Fisher-Yates shuffle of direct element children while keeping DOM & tab order synchronized. */
export function shuffleChildren(container: HTMLElement) {
  const items = Array.from(container.children);
  if (items.length <= 1) return;
  for (let i = items.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [items[i], items[j]] = [items[j], items[i]];
  }
  container.append(...items);
}

/**
 * Scheme A (one draw per page load):
 * For all `data-pin-candidate="true"` (or `data-pinned="true"`) items inside
 * `container`, pick 1 random winner per vendor, shuffle winners at the top, and
 * return non-selected candidates to their natural `data-chrono-rank` positions
 * with their `.pinned-badge` hidden. Preserves leading/trailing non-item nodes.
 */
export function shufflePinnedElements(
  container: HTMLElement,
  selector: string,
  random: () => number = Math.random,
) {
  const items = Array.from(container.querySelectorAll<HTMLElement>(selector));
  if (items.length <= 1) return;
  let candidateCount = 0;
  for (const el of items) {
    if (el.dataset.pinCandidate === 'true' || el.dataset.pinned === 'true') {
      candidateCount++;
    }
  }
  if (candidateCount <= 1) return;

  const anchor: ChildNode | null = items[items.length - 1].nextSibling;
  const resolved = resolveRandomPinnedOrder(
    items.map((el, idx) => ({
      el,
      pinCandidate:
        el.dataset.pinCandidate === 'true' || el.dataset.pinned === 'true',
      vendor: el.dataset.merchant ?? el.dataset.vendor ?? '',
      chronoRank:
        el.dataset.chronoRank !== undefined
          ? Number(el.dataset.chronoRank)
          : idx,
    })),
    random,
  );

  for (const { item, activePinned } of resolved) {
    const { el } = item;
    if (activePinned) el.dataset.pinned = 'true';
    else delete el.dataset.pinned;
    const badge = el.querySelector<HTMLElement>('[data-pin-badge]');
    if (badge) badge.hidden = !activePinned;
    container.insertBefore(el, anchor);
  }
}
