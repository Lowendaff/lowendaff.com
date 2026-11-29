import { LOCALE_STORAGE_KEY } from '../lib/i18n';
import { shuffleChildren } from '../lib/ui-client';

const isEn = Boolean(document.documentElement?.lang?.startsWith('en'));

// 1. Activate deferred non-blocking font stylesheets.
document
  .querySelectorAll<HTMLLinkElement>('link[data-deferred-fonts]')
  .forEach((link) => {
    link.media = 'all';
  });

// 2. Shuffle independent commercial & sponsor containers once on load.
document
  .querySelectorAll<HTMLElement>(
    '[data-ad-stack], [data-home-ads], [data-sponsor-grid]',
  )
  .forEach((container) => shuffleChildren(container));

// 3. Theme switcher, language switcher & mobile navigation menus (mutually exclusive popovers).
const picker = document.querySelector<HTMLDetailsElement>('.theme-picker');
const langPicker = document.querySelector<HTMLDetailsElement>('.lang-picker');
const mobileNav = document.querySelector<HTMLDetailsElement>('.mobile-nav');
const pickerSummary = picker?.querySelector('summary');
const langSummary = langPicker?.querySelector('summary');
const pickerButtons = picker?.querySelectorAll<HTMLButtonElement>(
  '[data-appearance-option]',
);
const rootEl = document.documentElement;
const appearanceKey = 'lowendaff-appearance';

const normalizeAppearance = (value: string | null | undefined) =>
  value === 'light' || value === 'dark' ? value : 'system';

const applyAppearance = (value: string | null | undefined) => {
  const appearance = normalizeAppearance(value);
  rootEl.dataset.appearance = appearance;
  if (appearance === 'system') delete rootEl.dataset.theme;
  else rootEl.dataset.theme = appearance;

  document
    .querySelectorAll<HTMLMetaElement>('[data-theme-color]')
    .forEach((meta) => {
      const mode =
        appearance === 'system' ? meta.dataset.themeColor : appearance;
      meta.content = mode === 'dark' ? '#191919' : '#f6f5f4';
    });

  const label = isEn
    ? { system: 'System', light: 'Light', dark: 'Dark' }[appearance]
    : { system: '跟随系统', light: '浅色', dark: '深色' }[appearance];
  const fullLabel = isEn ? `Theme: ${label}` : `外观：${label}`;
  pickerSummary?.setAttribute('aria-label', fullLabel);
  pickerSummary?.setAttribute('title', fullLabel);
  pickerButtons?.forEach((button) =>
    button.setAttribute(
      'aria-pressed',
      String(button.dataset.appearanceOption === appearance),
    ),
  );
};

if (picker) {
  applyAppearance(rootEl.dataset.appearance);
  picker.hidden = false;
  pickerButtons?.forEach((button) =>
    button.addEventListener('click', () => {
      const appearance = normalizeAppearance(button.dataset.appearanceOption);
      applyAppearance(appearance);
      try {
        if (appearance === 'system') localStorage.removeItem(appearanceKey);
        else localStorage.setItem(appearanceKey, appearance);
      } catch {
        /* Current-page switching still works when storage is unavailable. */
      }
      picker.open = false;
      // Restore keyboard focus without moving the current reading position.
      pickerSummary?.focus({ preventScroll: true });
    }),
  );
  window.addEventListener('storage', (event) => {
    if (event.key === appearanceKey || event.key === null)
      applyAppearance(event.newValue);
  });
  picker.addEventListener('focusout', (event) => {
    if (
      event.relatedTarget instanceof Node &&
      !picker.contains(event.relatedTarget)
    )
      picker.open = false;
  });
  picker.addEventListener('toggle', () => {
    if (picker.open) {
      if (langPicker) langPicker.open = false;
      if (mobileNav) mobileNav.open = false;
    }
  });
}

if (langPicker) {
  langPicker.addEventListener('focusout', (event) => {
    if (
      event.relatedTarget instanceof Node &&
      !langPicker.contains(event.relatedTarget)
    )
      langPicker.open = false;
  });
  langPicker.addEventListener('toggle', () => {
    if (langPicker.open) {
      if (picker) picker.open = false;
      if (mobileNav) mobileNav.open = false;
    }
  });
}

// Persist explicit language choice and preserve location.hash across locale switch.
document
  .querySelectorAll<HTMLAnchorElement>('a[data-set-locale]')
  .forEach((link) => {
    link.addEventListener('click', (event) => {
      const nextLocale = link.dataset.setLocale;
      if (nextLocale === 'zh' || nextLocale === 'en') {
        try {
          localStorage.setItem(LOCALE_STORAGE_KEY, nextLocale);
        } catch {
          /* Ignore storage errors in private mode. */
        }
      }
      if (langPicker) langPicker.open = false;
      if (mobileNav) mobileNav.open = false;
      if (
        !event.defaultPrevented &&
        event.button === 0 &&
        !event.metaKey &&
        !event.ctrlKey &&
        !event.shiftKey &&
        !event.altKey &&
        location.hash &&
        !link.getAttribute('href')?.includes('#')
      ) {
        event.preventDefault();
        location.assign(`${link.href}${location.hash}`);
      }
    });
  });

if (mobileNav) {
  mobileNav.addEventListener('toggle', () => {
    if (mobileNav.open) {
      if (picker) picker.open = false;
      if (langPicker) langPicker.open = false;
    }
    mobileNav
      .querySelector('summary')
      ?.setAttribute(
        'aria-label',
        mobileNav.open
          ? isEn
            ? 'Close navigation'
            : '关闭导航'
          : isEn
            ? 'Open navigation'
            : '打开导航',
      );
  });
  mobileNav.addEventListener('focusout', (event) => {
    if (
      event.relatedTarget instanceof Node &&
      !mobileNav.contains(event.relatedTarget)
    )
      mobileNav.open = false;
  });
}

document.addEventListener('keydown', (event) => {
  if (event.key !== 'Escape') return;
  if (picker?.open) {
    picker.open = false;
    pickerSummary?.focus({ preventScroll: true });
  }
  if (langPicker?.open) {
    langPicker.open = false;
    langSummary?.focus({ preventScroll: true });
  }
  if (mobileNav?.open) {
    mobileNav.open = false;
    mobileNav.querySelector('summary')?.focus({ preventScroll: true });
  }
});

document.addEventListener('click', (event) => {
  if (!(event.target instanceof Node)) return;
  if (picker?.open && !picker.contains(event.target)) picker.open = false;
  if (langPicker?.open && !langPicker.contains(event.target))
    langPicker.open = false;
  if (mobileNav?.open && !mobileNav.contains(event.target))
    mobileNav.open = false;
});

// 4. Delegated clipboard copy buttons.
const copyTimers = new WeakMap<HTMLButtonElement, number>();
document.addEventListener('click', async (event) => {
  const target = event.target;
  if (!(target instanceof Element)) return;
  const button = target.closest<HTMLButtonElement>('[data-copy]');
  if (!button) return;
  const status =
    button.parentElement?.querySelector<HTMLElement>('[data-copy-status]');
  const prevTimer = copyTimers.get(button);
  if (prevTimer) window.clearTimeout(prevTimer);
  try {
    await navigator.clipboard.writeText(button.dataset.copy || '');
    if (status) {
      status.textContent = isEn ? 'Copied' : '已复制';
      copyTimers.set(
        button,
        window.setTimeout(() => {
          status.textContent = '';
        }, 2200),
      );
    }
  } catch {
    if (status)
      status.textContent = isEn
        ? 'Copy failed — please select and copy manually'
        : '复制失败，请选中文字手动复制';
  }
});

// 5. Progressive Web Share API enhancement.
if (typeof navigator.share === 'function') {
  document
    .querySelectorAll<HTMLButtonElement>('[data-native-share]')
    .forEach((button) => {
      button.hidden = false;
      button.addEventListener('click', async () => {
        try {
          await navigator.share({
            title: button.dataset.shareTitle || document.title,
            text: button.dataset.shareText || '',
            url: button.dataset.shareUrl || window.location.href,
          });
        } catch {
          // User dismissed native share sheet.
        }
      });
    });
}
