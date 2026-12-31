import { acquireWriteSet, releaseWriteSet } from '../../../../features/worktree/worktree';
import { CHECK_STATE } from '../../notifications/errorRecovery';
import { writingSessionTitle } from '../../projects/writingSessionTitle';
import type { GetFn } from '../types';
import { writerWaiters } from '../writerWaiters';
import { folderLeasePathsOf } from './folderLeasePathsOf';
import { leaseKeeper } from './leaseKeeper';

export type FolderLease = Readonly<{
  throwIfLost: () => void;
}>;

export type FolderLeaseOutcome<T> =
  Readonly<{ kind: 'done'; value: T }> | Readonly<{ kind: 'busy'; writer: string | null }>;

type Params<T> = Readonly<{
  get: GetFn;
  path: string;
  folderName: string | null;
  holder: string;
  run: (lease: FolderLease) => Promise<T>;
}>;

export const holdFolderPath = async <T>({
  get,
  path,
  folderName,
  holder,
  run,
}: Params<T>): Promise<FolderLeaseOutcome<T>> => {
  const { isGranted, entries, blockedBy } = await acquireWriteSet({
    paths: folderLeasePathsOf({ state: get(), path }),
    holder,
  });
  if (!isGranted) {
    return { kind: 'busy', writer: writingSessionTitle({ state: get(), holder: blockedBy }) };
  }
  leaseKeeper.keep({ holder, entries, folderName });
  try {
    const value = await run({ throwIfLost: () => leaseKeeper.throwIfLost({ holder }) });
    return { kind: 'done', value };
  } finally {
    leaseKeeper.stop({ holder });
    await releaseWriteSet({ entries, holder }).catch((error: unknown) =>
      get().reportError({
        recovery: CHECK_STATE,
        title: `Couldn't release ${folderName ?? 'the folder'}`,
        error,
        severity: 'warning',
      }),
    );
    writerWaiters.wake();
  }
};
