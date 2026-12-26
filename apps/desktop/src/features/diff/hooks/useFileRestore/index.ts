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
  readonly branch: string | null;
  readonly head: string | null;
  readonly view: DiffView;
  readonly isReadOnly: boolean;
};

type PathParams = {
  readonly path: string;
};

const FALLBACK_BASE = 'the base branch';
const BRANCH_UNKNOWN = "The branch of this folder couldn't be read.";

export const useFileRestore = ({
  sessionId,
  mountId,
  worktreePath,
  baseBranch,
  branch,
  head,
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
    const restore = async ({ path }: PathParams): Promise<boolean> => {
      if (branch === null || head === null) {
        throw new Error(BRANCH_UNKNOWN);
      }
      return restoreMountFile({
        ...{ sessionId, mountId, worktreePath, baseBranch, base, branch, head },
        path,
      });
    };
    return {
      base,
      run: ({ path }) =>
        void restore({ path }).catch((error: unknown) =>
          reportError({
            recovery: NOTHING_CHANGED,
            title: `Couldn't restore ${path}`,
            error,
            sessionId,
          }),
        ),
    };
  }, [
    baseBranch,
    branch,
    canRestore,
    head,
    mountId,
    reportError,
    restoreMountFile,
    sessionId,
    worktreePath,
  ]);
};
