import type { SetFn } from './types';

type Params = {
  readonly set: SetFn;
  readonly ids: ReadonlyArray<string>;
  readonly worktreeCount: number;
};

export const markCleanupRunning = ({ set, ids, worktreeCount }: Params): void => {
  set((current) => ({
    cleanupProgress: worktreeCount > 0 ? { done: 0, total: worktreeCount } : null,
    cleanupRunning: {
      ...current.cleanupRunning,
      ...Object.fromEntries(ids.map((id) => [id, true as const])),
    },
    cleanupFailures: Object.fromEntries(
      Object.entries(current.cleanupFailures).filter(([id]) => !ids.includes(id)),
    ),
  }));
};
