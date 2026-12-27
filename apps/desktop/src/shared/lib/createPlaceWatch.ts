import { startPoll } from './usePoll/startPoll';

const STILL_MS = 300;
const SECOND_TRY_MS = 3000;
const MOVED_PX = 4;
const OWN_SCROLL_MS = 150;
const LOOK_MS = 500;
const CONTROL =
  'button, a[href], [role="button"], [role="option"], [role="menuitem"], [role="checkbox"]';
const REFUSED_ATTRIBUTE = 'data-press-refused';

type Place = Readonly<{
  box: DOMRect;
  since: number;
  movedAt: number | null;
  sizedAt: number | null;
}>;

type Refused = Readonly<{
  control: Element;
  at: number;
}>;

type Params = {
  readonly root: HTMLElement;
};

type PressParams = {
  readonly press: Readonly<{
    target: EventTarget | null;
    clientX: number;
    clientY: number;
  }>;
};

type BoxesParams = {
  readonly from: DOMRect;
  readonly to: DOMRect;
};

type InsideParams = {
  readonly box: DOMRect;
  readonly press: PressParams['press'];
};

const hasMoved = ({ from, to }: BoxesParams): boolean =>
  Math.abs(to.top - from.top) > MOVED_PX || Math.abs(to.left - from.left) > MOVED_PX;

const isSameBox = ({ from, to }: BoxesParams): boolean =>
  !hasMoved({ from, to }) &&
  Math.abs(to.right - from.right) <= MOVED_PX &&
  Math.abs(to.bottom - from.bottom) <= MOVED_PX;

const resized = ({ from, to }: BoxesParams): DOMRect =>
  from.width === to.width && from.height === to.height
    ? from
    : new DOMRect(from.left, from.top, to.width, to.height);

const isWhereSeen = ({ box, press: { clientX, clientY } }: InsideParams): boolean =>
  clientX >= box.left - MOVED_PX &&
  clientX <= box.right + MOVED_PX &&
  clientY >= box.top - MOVED_PX &&
  clientY <= box.bottom + MOVED_PX;

export type PlaceWatch = Readonly<{
  isStill: (params: PressParams) => boolean;
  refuse: () => void;
  dispose: () => void;
}>;

export const createPlaceWatch = ({ root }: Params): PlaceWatch => {
  const places = new WeakMap<Element, Place>();
  const listeners = new AbortController();
  const { signal } = listeners;
  let ownScrollAt = Number.NEGATIVE_INFINITY;
  let refused: Refused | null = null;
  let frame: number | null = null;
  let paintedTimer: ReturnType<typeof setTimeout> | null = null;
  let refusedTimer: ReturnType<typeof setTimeout> | null = null;

  const look = (): void => {
    const now = performance.now();
    const isOwnScroll = now - ownScrollAt < OWN_SCROLL_MS;
    let hasNews = false;
    for (const control of root.querySelectorAll(CONTROL)) {
      const box = control.getBoundingClientRect();
      const was = places.get(control);
      if (was === undefined) {
        places.set(control, { box, since: now, movedAt: null, sizedAt: null });
        continue;
      }
      if (!hasMoved({ from: was.box, to: box })) {
        const sizedAt = isSameBox({ from: was.box, to: box }) ? null : (was.sizedAt ?? now);
        const isSizeKept = sizedAt === null || now - sizedAt >= STILL_MS;
        places.set(control, {
          box: isSizeKept ? resized({ from: was.box, to: box }) : was.box,
          since: was.since,
          movedAt: null,
          sizedAt: isSizeKept ? null : sizedAt,
        });
        continue;
      }
      if (was.movedAt === null) {
        places.set(control, { ...was, movedAt: now });
        hasNews = true;
        continue;
      }
      places.set(control, {
        box,
        since: isOwnScroll ? was.since : was.movedAt,
        movedAt: null,
        sizedAt: null,
      });
    }
    if (hasNews) {
      lookOncePainted();
    }
  };

  const lookOncePainted = (): void => {
    frame ??= requestAnimationFrame(() => {
      paintedTimer = setTimeout(() => {
        frame = null;
        look();
      });
    });
  };

  const noteOwnScroll = (): void => {
    ownScrollAt = performance.now();
  };

  const sizes = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(lookOncePainted);
  for (let element: Element | null = root; element !== null; element = element.parentElement) {
    sizes?.observe(element);
  }
  const contents = new MutationObserver(lookOncePainted);
  contents.observe(root, { childList: true, subtree: true });
  document.addEventListener('scroll', lookOncePainted, { capture: true, passive: true, signal });
  document.addEventListener('wheel', noteOwnScroll, { capture: true, passive: true, signal });
  document.addEventListener('touchmove', noteOwnScroll, { capture: true, passive: true, signal });
  const stopLooking = startPoll({
    run: lookOncePainted,
    everyMs: LOOK_MS,
    gate: 'visible',
    isImmediate: false,
  });
  look();

  return {
    isStill: ({ press }) => {
      const control = press.target instanceof Element ? press.target.closest(CONTROL) : null;
      if (control === null || !root.contains(control)) {
        return true;
      }
      const now = performance.now();
      const place = places.get(control);
      const firstRefusedAt =
        refused !== null && refused.control === control && now - refused.at < SECOND_TRY_MS
          ? refused.at
          : now;
      const isSecondTry = now - firstRefusedAt >= STILL_MS;
      lookOncePainted();
      const to = control.getBoundingClientRect();
      const isAimed =
        place !== undefined &&
        (isWhereSeen({ box: place.box, press }) ||
          isSameBox({ from: place.box, to }) ||
          (place.sizedAt !== null &&
            now - place.sizedAt >= STILL_MS &&
            !hasMoved({ from: place.box, to })));
      const isTaken = isAimed && (isSecondTry || now - place.since >= STILL_MS);
      refused = isTaken ? null : { control, at: firstRefusedAt };
      return isTaken;
    },
    refuse: () => {
      if (refusedTimer !== null) {
        clearTimeout(refusedTimer);
      }
      root.setAttribute(REFUSED_ATTRIBUTE, '');
      refusedTimer = setTimeout(() => root.removeAttribute(REFUSED_ATTRIBUTE), STILL_MS);
    },
    dispose: () => {
      listeners.abort();
      sizes?.disconnect();
      contents.disconnect();
      stopLooking();
      if (frame !== null) {
        cancelAnimationFrame(frame);
      }
      if (paintedTimer !== null) {
        clearTimeout(paintedTimer);
      }
      if (refusedTimer !== null) {
        clearTimeout(refusedTimer);
      }
      root.removeAttribute(REFUSED_ATTRIBUTE);
    },
  };
};
