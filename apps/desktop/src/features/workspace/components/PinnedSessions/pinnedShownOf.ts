import type { Session } from '@goodboy/types';

export const PINNED_SHOWN_LIMIT = 5;

type Params = {
  readonly pinned: ReadonlyArray<Session>;
  readonly current: Session | null;
};

export type PinnedEntry = {
  readonly session: Session;
  readonly isGuest: boolean;
};

type Shown = {
  readonly shown: ReadonlyArray<PinnedEntry>;
  readonly hiddenCount: number;
};

export const pinnedShownOf = ({ pinned, current }: Params): Shown => {
  const isGuest = current !== null && !pinned.some((session) => session.id === current.id);
  const head = pinned.slice(0, PINNED_SHOWN_LIMIT).map((session) => ({ session, isGuest: false }));
  const hiddenCount = Math.max(0, pinned.length - PINNED_SHOWN_LIMIT);
  const hasCurrentInHead =
    current !== null && head.some((entry) => entry.session.id === current.id);
  const lifted =
    current !== null && !isGuest && !hasCurrentInHead
      ? [...head.slice(0, PINNED_SHOWN_LIMIT - 1), { session: current, isGuest: false }]
      : head;
  const withGuest =
    isGuest && current !== null ? [...lifted, { session: current, isGuest: true }] : lifted;
  return { shown: withGuest, hiddenCount };
};
