const PAGE_SETTLE_MS = 2000;
const PAGE_REST_MS = 150;
const SAME_PLACE_PX = 1;

export type ControlScroll = 'none' | 'wait' | 'scroll';

type Seen = {
  readonly element: Element;
  readonly top: number;
  readonly since: number;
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

type ArrivedParams = {
  readonly hintId: string;
  readonly element: Element;
  readonly isOffscreen: boolean;
};

export const createControlScroller = () => {
  const scrolledAt = new Map<string, number>();
  const shown = new Set<string>();
  let hasVisitorScrolled = false;
  let seen: Seen | null = null;

  const look = ({ element }: LookParams): Seen => {
    const { top } = element.getBoundingClientRect();
    if (seen?.element === element && Math.abs(seen.top - top) <= SAME_PLACE_PX) {
      return seen;
    }
    seen = { element, top, since: Date.now() };
    return seen;
  };

  return {
    next: ({ hintId, element, isScrollNeeded, isOffscreen }: NextParams): ControlScroll => {
      const { since } = look({ element });
      const firstAt = scrolledAt.get(hintId);
      if (!isScrollNeeded) {
        return 'none';
      }
      if (firstAt === undefined) {
        return 'scroll';
      }
      const hasPageMovedAway =
        shown.has(hintId) && isOffscreen && !hasVisitorScrolled && since - firstAt < PAGE_SETTLE_MS;
      if (!hasPageMovedAway) {
        return 'none';
      }
      return Date.now() - since < PAGE_REST_MS ? 'wait' : 'scroll';
    },
    arrived: ({ hintId, element, isOffscreen }: ArrivedParams): void => {
      look({ element });
      scrolledAt.set(hintId, scrolledAt.get(hintId) ?? Date.now());
      if (!isOffscreen) {
        shown.add(hintId);
      }
    },
    leaveToVisitor: (): void => {
      hasVisitorScrolled = true;
    },
    reset: (): void => {
      scrolledAt.clear();
      shown.clear();
      hasVisitorScrolled = false;
      seen = null;
    },
  };
};
