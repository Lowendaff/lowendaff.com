import {
  normalizeCountryCode,
  parseSearchQuery,
  searchTitleItems,
  segmentTitleHighlights,
  type TitleSearchItem,
} from '../lib/title-search';

const dialog = document.querySelector<HTMLDialogElement>(
  '[data-search-dialog]',
);

if (dialog && typeof dialog.showModal === 'function') {
  const input = dialog.querySelector<HTMLInputElement>('[data-search-input]');
  const clearBtn = dialog.querySelector<HTMLButtonElement>(
    '[data-search-clear]',
  );
  const closeBtn = dialog.querySelector<HTMLButtonElement>(
    '[data-search-close]',
  );
  const headingEl = dialog.querySelector<HTMLElement>('[data-search-heading]');
  const resultsEl = dialog.querySelector<HTMLElement>('[data-search-results]');
  const emptyBox = dialog.querySelector<HTMLElement>('[data-search-empty]');
  const emptyText = dialog.querySelector<HTMLElement>(
    '[data-search-empty-text]',
  );
  const retryBtn = dialog.querySelector<HTMLButtonElement>(
    '[data-search-retry]',
  );
  const itemTemplate = dialog.querySelector<HTMLTemplateElement>(
    '[data-search-item-template]',
  );
  const triggers = document.querySelectorAll<HTMLElement>('[data-search-open]');

  const endpoint = dialog.dataset.searchEndpoint || '/api/search-zh.json';
  const labelRecent = dialog.dataset.labelRecent || '';
  const labelMatches = dialog.dataset.labelMatches || '';
  const labelEmpty = dialog.dataset.labelEmpty || '';
  const labelNoRecords = dialog.dataset.labelNoRecords || '';
  const labelError = dialog.dataset.labelError || '';

  const isApplePlatform = /Mac|iPhone|iPad|iPod/i.test(
    navigator.platform || navigator.userAgent || '',
  );
  if (!isApplePlatform) {
    document
      .querySelectorAll<HTMLElement>('[data-search-kbd]')
      .forEach((kbd) => {
        kbd.textContent = 'Ctrl K';
      });
  }

  let cache: TitleSearchItem[] | null = null;
  let pendingFetch: Promise<TitleSearchItem[]> | null = null;
  let loadFailed = false;
  let activeIndex = 0;
  let lastTrigger: HTMLElement | null = null;

  const loadIndex = async (): Promise<TitleSearchItem[]> => {
    if (cache) return cache;
    if (pendingFetch) return pendingFetch;
    loadFailed = false;
    pendingFetch = fetch(endpoint, { headers: { Accept: 'application/json' } })
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.json() as Promise<TitleSearchItem[]>;
      })
      .then((data) => {
        cache = Array.isArray(data) ? data : [];
        pendingFetch = null;
        return cache;
      })
      .catch((err) => {
        pendingFetch = null;
        loadFailed = true;
        throw err;
      });
    return pendingFetch;
  };

  const getRenderedLinks = (): HTMLAnchorElement[] =>
    resultsEl
      ? [...resultsEl.querySelectorAll<HTMLAnchorElement>('[data-search-item]')]
      : [];

  const setActiveItem = (nextIndex: number, scroll = true) => {
    const links = getRenderedLinks();
    if (!links.length) {
      activeIndex = -1;
      return;
    }
    activeIndex = ((nextIndex % links.length) + links.length) % links.length;
    links.forEach((link, idx) => {
      const active = idx === activeIndex;
      link.dataset.active = active ? 'true' : 'false';
      if (active && scroll) {
        link.scrollIntoView({ block: 'nearest' });
      }
    });
  };

  const renderHighlightedTitle = (
    container: HTMLElement,
    title: string,
    query: string,
  ) => {
    container.textContent = '';
    for (const seg of segmentTitleHighlights(title, query)) {
      if (seg.match) {
        const mark = document.createElement('mark');
        mark.className = 'search-hit';
        mark.textContent = seg.text;
        container.appendChild(mark);
      } else {
        container.appendChild(document.createTextNode(seg.text));
      }
    }
  };

  const render = () => {
    if (!resultsEl || !emptyBox || !emptyText || !headingEl || !itemTemplate)
      return;

    const query = input?.value ?? '';
    if (clearBtn) clearBtn.hidden = query.length === 0;

    if (loadFailed) {
      headingEl.hidden = true;
      resultsEl.textContent = '';
      resultsEl.hidden = true;
      emptyText.textContent = labelError;
      if (retryBtn) retryBtn.hidden = false;
      emptyBox.hidden = false;
      activeIndex = -1;
      return;
    }

    if (!cache) {
      headingEl.hidden = false;
      headingEl.textContent = labelRecent;
      emptyBox.hidden = true;
      return;
    }

    if (retryBtn) retryBtn.hidden = true;

    const parsed = parseSearchQuery(query);
    const hasQuery = parsed.active;
    const matched = searchTitleItems(cache, query);

    if (matched.length === 0) {
      headingEl.hidden = true;
      resultsEl.textContent = '';
      resultsEl.hidden = true;
      emptyText.textContent = cache.length === 0 ? labelNoRecords : labelEmpty;
      emptyBox.hidden = false;
      activeIndex = -1;
      return;
    }

    emptyBox.hidden = true;
    headingEl.hidden = false;
    headingEl.textContent = hasQuery
      ? `${labelMatches} (${matched.length})`
      : labelRecent;

    const frag = document.createDocumentFragment();
    matched.forEach((item, idx) => {
      const clone = itemTemplate.content.cloneNode(true) as DocumentFragment;
      const link = clone.querySelector<HTMLAnchorElement>('[data-search-item]');
      const flagSlot = clone.querySelector<HTMLElement>('[data-item-flag]');
      const flagFallback = clone.querySelector<HTMLElement>(
        '[data-item-flag-fallback]',
      );
      const titleSlot = clone.querySelector<HTMLElement>('[data-item-title]');
      const typeSlot = clone.querySelector<HTMLElement>('[data-item-type]');
      const dateSlot = clone.querySelector<HTMLTimeElement>('[data-item-date]');
      const arrowIcon = clone.querySelector<HTMLElement>('[data-item-arrow]');
      const externalIcon = clone.querySelector<HTMLElement>(
        '[data-item-external]',
      );

      if (!link || !titleSlot) return;
      link.href = item.href;
      if (item.external) {
        link.target = '_blank';
        link.rel = 'noopener noreferrer';
        if (arrowIcon) arrowIcon.hidden = true;
        if (externalIcon) externalIcon.hidden = false;
      }

      if (flagSlot && item.flag) {
        if (flagFallback) flagFallback.remove();
        if (
          parsed.countries.length > 0 &&
          parsed.countries.includes(normalizeCountryCode(item.country))
        ) {
          flagSlot.dataset.matched = 'true';
        }
        const badge = document.createElement('span');
        badge.className = 'flag-badge';
        badge.style.width = '20px';
        badge.style.height = '15px';
        const img = document.createElement('img');
        img.src = item.flag;
        img.width = 20;
        img.height = 15;
        img.alt = '';
        img.decoding = 'async';
        badge.appendChild(img);
        flagSlot.appendChild(badge);
      }

      renderHighlightedTitle(titleSlot, item.title, query);

      if (typeSlot) typeSlot.textContent = item.typeLabel;
      if (dateSlot) {
        dateSlot.dateTime = item.date;
        dateSlot.textContent = item.date;
      }

      link.addEventListener('pointermove', () => {
        if (activeIndex !== idx) setActiveItem(idx, false);
      });
      link.addEventListener('click', () => {
        closeSearch(false);
      });

      frag.appendChild(clone);
    });

    resultsEl.textContent = '';
    resultsEl.hidden = false;
    resultsEl.appendChild(frag);
    setActiveItem(0, false);
  };

  const closeOpenHeaderMenus = () => {
    document
      .querySelectorAll<HTMLDetailsElement>(
        '.theme-picker[open], .lang-picker[open], .mobile-nav[open]',
      )
      .forEach((menu) => {
        menu.open = false;
      });
  };

  const openSearch = (trigger?: HTMLElement | null) => {
    if (dialog.open) {
      input?.focus({ preventScroll: true });
      input?.select();
      return;
    }
    closeOpenHeaderMenus();
    lastTrigger =
      trigger ??
      (document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null);
    dialog.showModal();
    document.documentElement.dataset.searchOpen = 'true';
    render();
    input?.focus({ preventScroll: true });
    input?.select();

    if (!cache) {
      loadIndex()
        .then(() => {
          if (dialog.open) render();
        })
        .catch(() => {
          if (dialog.open) render();
        });
    }
  };

  const closeSearch = (restoreFocus = true) => {
    if (!dialog.open) return;
    dialog.close();
    delete document.documentElement.dataset.searchOpen;
    if (restoreFocus && lastTrigger && lastTrigger.isConnected) {
      lastTrigger.focus({ preventScroll: true });
    }
    lastTrigger = null;
  };

  triggers.forEach((btn) => {
    btn.addEventListener(
      'pointerenter',
      () => {
        void loadIndex().catch(() => {});
      },
      { once: true, passive: true },
    );
    btn.addEventListener('click', () => openSearch(btn));
  });

  closeBtn?.addEventListener('click', () => closeSearch(true));

  clearBtn?.addEventListener('click', () => {
    if (!input) return;
    input.value = '';
    render();
    input.focus({ preventScroll: true });
  });

  retryBtn?.addEventListener('click', () => {
    loadIndex()
      .then(() => {
        if (dialog.open) render();
      })
      .catch(() => {
        if (dialog.open) render();
      });
    input?.focus({ preventScroll: true });
  });

  input?.addEventListener('input', () => {
    render();
  });

  input?.addEventListener('keydown', (event) => {
    if (event.isComposing || event.key === 'Process') return;
    if (event.key === 'ArrowDown') {
      const links = getRenderedLinks();
      if (!links.length) return;
      event.preventDefault();
      setActiveItem(activeIndex + 1, true);
    } else if (event.key === 'ArrowUp') {
      const links = getRenderedLinks();
      if (!links.length) return;
      event.preventDefault();
      setActiveItem(activeIndex - 1, true);
    } else if (event.key === 'Enter') {
      const links = getRenderedLinks();
      const target = links[activeIndex];
      if (!target) return;
      event.preventDefault();
      const openNewTab =
        target.target === '_blank' || event.metaKey || event.ctrlKey;
      closeSearch(false);
      if (openNewTab) {
        window.open(target.href, '_blank', 'noopener,noreferrer');
      } else {
        window.location.assign(target.href);
      }
    }
  });

  let backdropPointerDown = false;
  dialog.addEventListener('pointerdown', (event) => {
    backdropPointerDown = event.target === dialog;
  });
  dialog.addEventListener('click', (event) => {
    if (backdropPointerDown && event.target === dialog) {
      closeSearch(true);
    }
    backdropPointerDown = false;
  });

  dialog.addEventListener('cancel', (event) => {
    event.preventDefault();
    closeSearch(true);
  });

  dialog.addEventListener('close', () => {
    delete document.documentElement.dataset.searchOpen;
  });

  const isEditableTarget = (target: EventTarget | null): boolean => {
    if (!(target instanceof HTMLElement)) return false;
    if (target.isContentEditable) return true;
    const tag = target.tagName;
    return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT';
  };

  document.addEventListener('keydown', (event) => {
    if (event.isComposing || event.key === 'Process') return;

    if (
      (event.metaKey || event.ctrlKey) &&
      !event.altKey &&
      !event.shiftKey &&
      event.key.toLowerCase() === 'k'
    ) {
      event.preventDefault();
      if (dialog.open) closeSearch(true);
      else openSearch(triggers[0] ?? null);
      return;
    }

    if (dialog.open && event.key === 'Escape') {
      event.preventDefault();
      closeSearch(true);
      return;
    }

    if (
      !dialog.open &&
      event.key === '/' &&
      !event.metaKey &&
      !event.ctrlKey &&
      !event.altKey &&
      !isEditableTarget(event.target)
    ) {
      event.preventDefault();
      openSearch(triggers[0] ?? null);
    }
  });
}
