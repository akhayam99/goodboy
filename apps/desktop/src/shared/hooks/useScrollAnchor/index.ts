import { useCallback, useLayoutEffect, useRef, type RefObject } from 'react';
import { revealSlideOf, useHoldAppScroll } from '@goodboy/ui';
import { anchorShift } from './anchorShift';
import { pickAnchor } from './pickAnchor';

const SCROLL_IDLE_MS = 150;
const GESTURE_LIVE_MS = 120;
const INPUT_EVENTS = ['keydown', 'pointerdown'] as const;
const GESTURE_EVENTS = ['wheel', 'touchmove'] as const;
const ANCHOR_KEY_ATTRIBUTE = 'data-anchor-key';

type MeasuredParams = {
  readonly key: string;
  readonly px: number;
};

type Params = {
  readonly viewportRef: RefObject<HTMLElement | null>;
  readonly rowSelector: string;
  readonly shouldHold?: () => boolean;
  readonly isTopTracked?: boolean;
  readonly onRowMeasured?: (params: MeasuredParams) => void;
};

type Anchor = {
  readonly row: Element;
  readonly offset: number;
};

type SizeParams = {
  readonly entry: ResizeObserverEntry;
};

const heightOf = ({ entry }: SizeParams): number =>
  entry.borderBoxSize?.[0]?.blockSize ?? entry.contentRect.height;

export const useScrollAnchor = ({
  viewportRef,
  rowSelector,
  shouldHold,
  isTopTracked = false,
  onRowMeasured,
}: Params) => {
  const holdRef = useRef(shouldHold);
  holdRef.current = shouldHold;
  const measuredRef = useRef(onRowMeasured);
  measuredRef.current = onRowMeasured;
  const holdAppScroll = useHoldAppScroll();
  const holdAppScrollRef = useRef(holdAppScroll);
  holdAppScrollRef.current = holdAppScroll;
  const isSuspended = useRef(false);
  const releaseRef = useRef<(() => void) | null>(null);

  const suspend = useCallback(() => {
    isSuspended.current = true;
    releaseRef.current?.();
  }, []);

  useLayoutEffect(() => {
    const viewport = viewportRef.current;
    if (viewport === null || typeof ResizeObserver === 'undefined') {
      return;
    }
    viewport.style.overflowAnchor = 'none';
    let anchor: Anchor | null = null;
    let isDragging = false;
    let lastGestureAt = Number.NEGATIVE_INFINITY;
    let pendingShift = 0;
    let ownTop: number | null = null;
    let flushTimer: ReturnType<typeof setTimeout> | null = null;
    let idleTimer: ReturnType<typeof setTimeout> | null = null;
    const observed = new Set<Element>();

    const viewportTop = () => viewport.getBoundingClientRect().top;
    const layoutTop = () => viewportTop() - revealSlideOf({ element: viewport });
    let savedTop = layoutTop();

    const record = () => {
      savedTop = layoutTop();
      const rows = viewport.querySelectorAll(rowSelector);
      const top = viewportTop();
      const index = pickAnchor({
        count: rows.length,
        bottomOf: ({ index: at }) => (rows[at]?.getBoundingClientRect().bottom ?? top) - top,
        edge: 0,
      });
      const row = index === null ? undefined : rows[index];
      anchor = row === undefined ? null : { row, offset: row.getBoundingClientRect().top - top };
    };

    const isHeld = () => isSuspended.current || isDragging || holdRef.current?.() === true;

    const topShift = () =>
      isTopTracked
        ? anchorShift({ savedOffset: savedTop, currentOffset: layoutTop(), isHeld: isHeld() })
        : 0;

    const gestureLeftMs = () => GESTURE_LIVE_MS - (performance.now() - lastGestureAt);

    const clearFlush = () => {
      if (flushTimer !== null) {
        clearTimeout(flushTimer);
        flushTimer = null;
      }
    };

    const compensate = () => {
      if (anchor === null || !anchor.row.isConnected) {
        record();
        return;
      }
      if (isHeld()) {
        pendingShift = 0;
      }
      const shift =
        anchorShift({
          savedOffset: anchor.offset,
          currentOffset: anchor.row.getBoundingClientRect().top - viewportTop(),
          isHeld: isHeld(),
        }) + topShift();
      const leftMs = gestureLeftMs();
      if (leftMs > 0) {
        pendingShift += shift;
        if (pendingShift !== 0 && flushTimer === null) {
          flushTimer = setTimeout(flush, leftMs);
        }
        record();
        return;
      }
      const total = shift + pendingShift;
      pendingShift = 0;
      if (total !== 0) {
        holdAppScrollRef.current();
        viewport.scrollTop += total;
        ownTop = viewport.scrollTop;
      }
      record();
    };

    const flush = () => {
      flushTimer = null;
      const leftMs = gestureLeftMs();
      if (leftMs > 0) {
        flushTimer = setTimeout(flush, leftMs);
        return;
      }
      compensate();
    };

    const clearIdle = () => {
      if (idleTimer !== null) {
        clearTimeout(idleTimer);
        idleTimer = null;
      }
    };

    const scheduleRelease = () => {
      clearIdle();
      idleTimer = setTimeout(() => {
        idleTimer = null;
        if (isDragging) {
          return;
        }
        isSuspended.current = false;
        record();
      }, SCROLL_IDLE_MS);
    };
    releaseRef.current = scheduleRelease;

    const resize = new ResizeObserver((entries) => {
      const measured = measuredRef.current;
      if (measured !== undefined) {
        for (const entry of entries) {
          const key = entry.target.getAttribute(ANCHOR_KEY_ATTRIBUTE);
          const px = heightOf({ entry });
          if (key !== null && px > 0) {
            measured({ key, px });
          }
        }
      }
      compensate();
    });

    if (isTopTracked) {
      resize.observe(viewport);
    }

    const syncRows = () => {
      for (const row of observed) {
        if (!row.isConnected) {
          resize.unobserve(row);
          observed.delete(row);
        }
      }
      const content = viewport.firstElementChild;
      const targets = [
        ...(content === null ? [] : [content]),
        ...viewport.querySelectorAll(rowSelector),
      ];
      for (const row of targets) {
        if (!observed.has(row)) {
          observed.add(row);
          resize.observe(row);
        }
      }
    };

    let syncFrame: number | null = null;
    const scheduleSync = () => {
      if (syncFrame !== null) {
        return;
      }
      syncFrame = requestAnimationFrame(() => {
        syncFrame = null;
        syncRows();
      });
    };
    const mutate = new MutationObserver(scheduleSync);
    mutate.observe(viewport, { childList: true, subtree: true });

    const onScroll = () => {
      const isOwnWrite = ownTop !== null && viewport.scrollTop === ownTop;
      ownTop = null;
      if (!isOwnWrite) {
        lastGestureAt = performance.now();
      }
      if (isSuspended.current) {
        scheduleRelease();
      }
      record();
    };

    const onInput = () => {
      clearIdle();
      isSuspended.current = false;
    };

    const onGesture = () => {
      ownTop = null;
      lastGestureAt = performance.now();
      onInput();
    };

    const root = viewport.parentElement;
    const onRootPointerDown = (event: PointerEvent) => {
      if (event.target instanceof Node && viewport.contains(event.target)) {
        return;
      }
      isDragging = true;
      isSuspended.current = true;
      clearIdle();
    };
    const onPointerUp = () => {
      if (!isDragging) {
        return;
      }
      isDragging = false;
      scheduleRelease();
    };

    syncRows();
    record();
    viewport.addEventListener('scroll', onScroll, { passive: true });
    for (const name of INPUT_EVENTS) {
      viewport.addEventListener(name, onInput, { passive: true });
    }
    for (const name of GESTURE_EVENTS) {
      viewport.addEventListener(name, onGesture, { passive: true });
    }
    root?.addEventListener('pointerdown', onRootPointerDown, { capture: true });
    window.addEventListener('pointerup', onPointerUp);
    window.addEventListener('pointercancel', onPointerUp);
    return () => {
      releaseRef.current = null;
      clearIdle();
      clearFlush();
      if (syncFrame !== null) {
        cancelAnimationFrame(syncFrame);
      }
      resize.disconnect();
      mutate.disconnect();
      viewport.removeEventListener('scroll', onScroll);
      for (const name of INPUT_EVENTS) {
        viewport.removeEventListener(name, onInput);
      }
      for (const name of GESTURE_EVENTS) {
        viewport.removeEventListener(name, onGesture);
      }
      root?.removeEventListener('pointerdown', onRootPointerDown, { capture: true });
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('pointercancel', onPointerUp);
    };
  }, [rowSelector, viewportRef, isTopTracked]);

  return { suspend };
};
