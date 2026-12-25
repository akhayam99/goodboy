import { useCallback, useMemo } from 'react';
import type { SessionId } from '@goodboy/types';
import { useAppStore } from '../../../../store';
import { sessionPlace } from '../../../../store/slices/navigation/place';
import type { ExploreGroup } from '../../FilesMode/exploreGroupsOf';
import { useExploreRoot } from '../../FilesMode/useExploreRoot';

type PickParams = {
  readonly mountPath: string | null;
};

type Params = {
  readonly sessionId: SessionId;
  readonly worktreePath: string;
};

export type ChangesPlace = Readonly<{
  project: string;
  branches: ReadonlyArray<ExploreGroup>;
}>;

const NO_BRANCHES: ReadonlyArray<ExploreGroup> = [];

export const useChangesPlace = ({ sessionId, worktreePath }: Params): ChangesPlace => {
  const navigate = useAppStore((state) => state.navigate);
  const isPicker = useAppStore((state) => state.activeLens?.[sessionId] === 'files');
  const onPick = useCallback(
    ({ mountPath }: PickParams) => {
      if (mountPath === null || mountPath === worktreePath) {
        return;
      }
      navigate({
        to: sessionPlace({
          sessionId,
          lens: 'files',
          target: { kind: 'diff', mountPath, focus: null },
        }),
        mode: 'replace',
      });
    },
    [navigate, sessionId, worktreePath],
  );
  const { target, groups, rowCount } = useExploreRoot({
    sessionId,
    pinnedPath: worktreePath,
    onPick,
  });
  const project = 'projectName' in target ? target.projectName : '';
  const canSwitch = isPicker && rowCount > 1;
  return useMemo(
    () => ({ project, branches: canSwitch ? groups : NO_BRANCHES }),
    [project, canSwitch, groups],
  );
};
