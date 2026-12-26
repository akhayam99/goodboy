import { useMemo } from 'react';
import type { DiffView, MountId, SessionId } from '@goodboy/types';
import { useAppStore } from '../../../../store';
import { NOTHING_CHANGED } from '../../../../store/slices/notifications/errorRecovery';
import type { DiffFileRestore } from '../../components/DiffView/types';

type Params = {
  readonly sessionId: SessionId;
  readonly mountId: MountId | null;
  readonly worktreePath: string;
  readonly baseBranch: string | null;
  readonly view: DiffView;
  readonly isReadOnly: boolean;
};

const FALLBACK_BASE = 'the base branch';

export const useFileRestore = ({
  sessionId,
  mountId,
  worktreePath,
  baseBranch,
  view,
  isReadOnly,
}: Params): DiffFileRestore | null => {
  const restoreMountFile = useAppStore((s) => s.restoreMountFile);
  const reportError = useAppStore((s) => s.reportError);
  const canRestore = mountId !== null && !isReadOnly && view.kind !== 'commit';
  return useMemo<DiffFileRestore | null>(() => {
    if (!canRestore) {
      return null;
    }
    const base = baseBranch ?? FALLBACK_BASE;
    return {
      base,
      run: ({ path }) =>
        void restoreMountFile({
          ...{ sessionId, mountId, worktreePath, baseBranch, base },
          path,
        }).catch((error: unknown) =>
          reportError({
            recovery: NOTHING_CHANGED,
            title: `Couldn't restore ${path}`,
            error,
            sessionId,
          }),
        ),
    };
  }, [baseBranch, canRestore, mountId, reportError, restoreMountFile, sessionId, worktreePath]);
};
