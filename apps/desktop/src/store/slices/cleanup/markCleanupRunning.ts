import type { SetFn } from './types';

type Params = {
  readonly set: SetFn;
  readonly ids: ReadonlyArray<string>;
};

export const markCleanupRunning = ({ set, ids }: Params): void => {
  set((current) => ({
    cleanupProgress: { done: 0, total: ids.length },
    cleanupRunning: {
      ...current.cleanupRunning,
      ...Object.fromEntries(ids.map((id) => [id, true as const])),
    },
    cleanupFailures: Object.fromEntries(
      Object.entries(current.cleanupFailures).filter(([id]) => !ids.includes(id)),
    ),
  }));
};
