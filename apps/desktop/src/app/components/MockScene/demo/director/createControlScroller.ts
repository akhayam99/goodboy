const PAGE_SETTLE_MS = 2000;
const PAGE_SETTLE_FRAMES = 40;
const PAGE_REST_MS = 150;
const PAGE_REST_FRAMES = 5;
const SAME_PLACE_PX = 1;

export type ControlScroll = 'none' | 'wait' | 'scroll';

type Moment = {
  readonly at: number;
  readonly frame: number;
};

type Seen = {
  readonly element: Element;
  readonly top: number;
  readonly since: Moment;
};

type Params = {
  readonly view: Window;
};

type NextParams = {
  readonly hintId: string;
  readonly element: Element;
  readonly isScrollNeeded: boolean;
  readonly isOffscreen: boolean;
};

type LookParams = {
  readonly element: Element;
};

type SettlingParams = {
  readonly from: Moment;
  readonly to: Moment;
};

type ArrivedParams = {
  readonly hintId: string;
  readonly element: Element;
  readonly isOffscreen: boolean;
};

const isSettling = ({ from, to }: SettlingParams): boolean =>
  to.at - from.at < PAGE_SETTLE_MS || to.frame - from.frame < PAGE_SETTLE_FRAMES;

const isAtRest = ({ from, to }: SettlingParams): boolean =>
  to.at - from.at >= PAGE_REST_MS && to.frame - from.frame >= PAGE_REST_FRAMES;

export const createControlScroller = ({ view }: Params) => {
  const wantedSince = new Map<string, Moment>();
  const scrolled = new Map<string, Moment>();
  const shown = new Set<string>();
  let hasVisitorScrolled = false;
  let seen: Seen | null = null;
  let frame = 0;
  let isCounting = false;

  const now = (): Moment => ({ at: Date.now(), frame });

  const isReturnOpen = (): boolean => {
    const to = now();
    return [...scrolled.values()].some((from) => isSettling({ from, to }));
  };

  const countFrame = (): void => {
    if (isCounting) {
      return;
    }
    isCounting = true;
    view.requestAnimationFrame(() => {
      isCounting = false;
      frame += 1;
      if (isReturnOpen()) {
        countFrame();
      }
    });
  };

  const look = ({ element }: LookParams): Seen => {
    const { top } = element.getBoundingClientRect();
    if (seen?.element === element && Math.abs(seen.top - top) <= SAME_PLACE_PX) {
      return seen;
    }
    seen = { element, top, since: now() };
    return seen;
  };

  return {
    next: ({ hintId, element, isScrollNeeded, isOffscreen }: NextParams): ControlScroll => {
      const { since } = look({ element });
      if (!isScrollNeeded) {
        return 'none';
      }
      const first = scrolled.get(hintId);
      const hasPageMovedAway =
        first !== undefined &&
        shown.has(hintId) &&
        isOffscreen &&
        !hasVisitorScrolled &&
        isSettling({ from: first, to: now() });
      if (first !== undefined && !hasPageMovedAway) {
        return 'none';
      }
      const to = now();
      const wanted = wantedSince.get(hintId) ?? to;
      wantedSince.set(hintId, wanted);
      if (isAtRest({ from: since, to }) || !isSettling({ from: wanted, to })) {
        return 'scroll';
      }
      countFrame();
      return 'wait';
    },
    arrived: ({ hintId, element, isOffscreen }: ArrivedParams): void => {
      look({ element });
      wantedSince.delete(hintId);
      scrolled.set(hintId, scrolled.get(hintId) ?? now());
      if (!isOffscreen) {
        shown.add(hintId);
      }
      countFrame();
    },
    leaveToVisitor: (): void => {
      hasVisitorScrolled = true;
    },
    reset: (): void => {
      wantedSince.clear();
      scrolled.clear();
      shown.clear();
      hasVisitorScrolled = false;
      seen = null;
    },
  };
};
