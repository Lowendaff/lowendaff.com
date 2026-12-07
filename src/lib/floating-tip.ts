import {
  autoUpdate,
  computePosition,
  flip,
  offset,
  shift,
  type Placement,
} from '@floating-ui/dom';

function startFloatingPosition(
  reference: HTMLElement,
  floating: HTMLElement,
  placement: Placement = 'bottom-start',
  offsetPx = 6,
): () => void {
  floating.style.position = 'fixed';
  floating.style.left = '0px';
  floating.style.top = '0px';
  floating.style.margin = '0';

  const update = () => {
    void computePosition(reference, floating, {
      strategy: 'fixed',
      placement,
      middleware: [offset(offsetPx), flip(), shift({ padding: 12 })],
    }).then(({ x, y }) => {
      floating.style.left = `${Math.round(x)}px`;
      floating.style.top = `${Math.round(y)}px`;
    });
  };

  return autoUpdate(reference, floating, update);
}

/**
 * Heading tooltip hints (`HintHeading.astro`) positioned with `@floating-ui/dom`
 * and shared page-level Escape / outside-pointer dismissal.
 */
export function initHintHeadings(scope: ParentNode = document): void {
  const roots = Array.from(
    scope.querySelectorAll<HTMLElement>('[data-heading-hint]'),
  );
  if (!roots.length) return;

  const controllers = roots.map((root) => {
    const trigger = root.querySelector<HTMLButtonElement>(
      '[data-hint-trigger]',
    )!;
    const content = root.querySelector<HTMLElement>('[data-hint-content]')!;
    let pinned = false;
    let hovering = false;
    let dismissed = false;
    let stopAutoUpdate: (() => void) | null = null;

    const render = () => {
      const shouldShow =
        !dismissed &&
        (pinned || hovering || root.contains(document.activeElement));
      if (shouldShow) {
        content.hidden = false;
        if (!stopAutoUpdate) {
          stopAutoUpdate = startFloatingPosition(
            trigger,
            content,
            'bottom-start',
            6,
          );
        }
      } else {
        content.hidden = true;
        if (stopAutoUpdate) {
          stopAutoUpdate();
          stopAutoUpdate = null;
        }
      }
    };

    root.addEventListener('pointerenter', (event) => {
      if (event.pointerType === 'mouse') {
        hovering = true;
        dismissed = false;
        render();
      }
    });
    root.addEventListener('pointerleave', () => {
      hovering = false;
      render();
    });
    root.addEventListener('focusin', () => {
      dismissed = false;
      render();
    });
    root.addEventListener('focusout', () => {
      pinned = false;
      queueMicrotask(render);
    });
    trigger.addEventListener('click', () => {
      pinned = !pinned;
      dismissed = !pinned;
      render();
    });
    return {
      root,
      dismiss() {
        if (!pinned && !hovering && !root.contains(document.activeElement)) {
          return;
        }
        pinned = false;
        dismissed = true;
        render();
      },
    };
  });

  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') {
      controllers.forEach((c) => c.dismiss());
    }
  });
  document.addEventListener('pointerdown', (event) => {
    const target = event.target as Node | null;
    controllers.forEach((c) => {
      if (!target || !c.root.contains(target)) c.dismiss();
    });
  });
}

let tipCounter = 0;

/**
 * Delegated `@floating-ui/dom` tooltip for `[data-tip]` elements inside `root`.
 * Supports pointer hover, keyboard focus, touch tap, and Escape dismissal.
 */
export function bindDelegatedFloatingTips(root: HTMLElement): () => void {
  const tipEl = document.createElement('div');
  const tipId = `floating-tip-${++tipCounter}`;
  tipEl.id = tipId;
  tipEl.className = 'floating-tip';
  tipEl.setAttribute('role', 'tooltip');
  tipEl.hidden = true;
  document.body.appendChild(tipEl);

  let activeTarget: HTMLElement | null = null;
  let prevDescribedBy: string | null = null;
  let stopAutoUpdate: (() => void) | null = null;

  const hide = () => {
    if (stopAutoUpdate) {
      stopAutoUpdate();
      stopAutoUpdate = null;
    }
    if (activeTarget) {
      if (prevDescribedBy) {
        activeTarget.setAttribute('aria-describedby', prevDescribedBy);
      } else if (activeTarget.getAttribute('aria-describedby') === tipId) {
        activeTarget.removeAttribute('aria-describedby');
      }
      activeTarget = null;
      prevDescribedBy = null;
    }
    tipEl.hidden = true;
  };

  const showFor = (target: HTMLElement) => {
    const text = target.dataset.tip?.trim();
    if (!text) {
      hide();
      return;
    }
    if (activeTarget === target && !tipEl.hidden) {
      tipEl.textContent = text;
      return;
    }
    hide();
    activeTarget = target;
    prevDescribedBy = target.getAttribute('aria-describedby');
    target.setAttribute(
      'aria-describedby',
      prevDescribedBy ? `${prevDescribedBy} ${tipId}` : tipId,
    );
    tipEl.textContent = text;
    tipEl.hidden = false;
    const placement =
      (target.dataset.tipPlacement as Placement | undefined) || 'top';
    stopAutoUpdate = startFloatingPosition(target, tipEl, placement, 7);
  };

  const findTipTarget = (node: EventTarget | null): HTMLElement | null => {
    if (!(node instanceof Element)) return null;
    const hit = node.closest<HTMLElement>('[data-tip]');
    return hit && root.contains(hit) ? hit : null;
  };

  const onPointerOver = (ev: PointerEvent) => {
    if (ev.pointerType !== 'mouse') return;
    const target = findTipTarget(ev.target);
    if (target) showFor(target);
  };

  const onPointerOut = (ev: PointerEvent) => {
    if (!activeTarget) return;
    const related = ev.relatedTarget as Node | null;
    if (related && activeTarget.contains(related)) return;
    if (activeTarget === document.activeElement) return;
    hide();
  };

  const onFocusIn = (ev: FocusEvent) => {
    const target = findTipTarget(ev.target);
    if (target) showFor(target);
  };

  const onFocusOut = () => {
    queueMicrotask(() => {
      const focused = findTipTarget(document.activeElement);
      if (focused) showFor(focused);
      else hide();
    });
  };

  const onClick = (ev: MouseEvent) => {
    const target = findTipTarget(ev.target);
    if (target) {
      showFor(target);
    }
  };

  const onKeyDown = (ev: KeyboardEvent) => {
    if (ev.key === 'Escape') hide();
  };

  const onDocPointerDown = (ev: PointerEvent) => {
    if (!activeTarget) return;
    const target = ev.target as Node | null;
    if (target && activeTarget.contains(target)) return;
    hide();
  };

  root.addEventListener('pointerover', onPointerOver);
  root.addEventListener('pointerout', onPointerOut);
  root.addEventListener('focusin', onFocusIn);
  root.addEventListener('focusout', onFocusOut);
  root.addEventListener('click', onClick);
  document.addEventListener('keydown', onKeyDown);
  document.addEventListener('pointerdown', onDocPointerDown);

  return () => {
    hide();
    root.removeEventListener('pointerover', onPointerOver);
    root.removeEventListener('pointerout', onPointerOut);
    root.removeEventListener('focusin', onFocusIn);
    root.removeEventListener('focusout', onFocusOut);
    root.removeEventListener('click', onClick);
    document.removeEventListener('keydown', onKeyDown);
    document.removeEventListener('pointerdown', onDocPointerDown);
    tipEl.remove();
  };
}
