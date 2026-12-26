import { useCallback } from 'react';
import type { SessionId } from '@goodboy/types';
import { useAppStore } from '../../../../store';
import { branchPlace } from '../../../../store/slices/navigation/place';
import type { ExploreGroup } from '../../FilesMode/exploreGroupsOf';
import { useExploreRoot } from '../../FilesMode/useExploreRoot';

type PickParams = {
  readonly mountPath: string | null;
};

type Params = {
  readonly sessionId: SessionId;
  readonly worktreePath: string;
};

const NO_BRANCHES: ReadonlyArray<ExploreGroup> = [];

export const useChangesBranches = ({
  sessionId,
  worktreePath,
}: Params): ReadonlyArray<ExploreGroup> => {
  const navigate = useAppStore((state) => state.navigate);
  const onPick = useCallback(
    ({ mountPath }: PickParams) => {
      if (mountPath === null || mountPath === worktreePath) {
        return;
      }
      navigate({
        to: branchPlace({ sessionId, mountPath, tab: 'files' }),
        mode: 'replace',
      });
    },
    [navigate, sessionId, worktreePath],
  );
  const { groups, rowCount } = useExploreRoot({ sessionId, pinnedPath: worktreePath, onPick });
  return rowCount > 1 ? groups : NO_BRANCHES;
};
