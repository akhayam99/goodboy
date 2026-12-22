import type { SetFn } from './types';

type Params = {
  readonly set: SetFn;
  readonly ids: ReadonlyArray<string>;
  readonly worktreeCount: number;
  readonly isBulk: boolean;
};

export const markCleanupRunning = ({ set, ids, worktreeCount, isBulk }: Params): void => {
  set((current) => ({
    cleanupProgress: { isBulk, done: 0, total: worktreeCount > 0 ? worktreeCount : null },
    cleanupRunning: {
      ...current.cleanupRunning,
      ...Object.fromEntries(ids.map((id) => [id, true as const])),
    },
    cleanupFailures: Object.fromEntries(
      Object.entries(current.cleanupFailures).filter(([id]) => !ids.includes(id)),
    ),
  }));
};
