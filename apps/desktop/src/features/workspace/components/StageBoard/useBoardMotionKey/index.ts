import { useMemo } from 'react';
import type { WorkspaceId } from '@goodboy/types';
import { useAppStore, useSelectedProjectIds, useSessionViewPrefs } from '../../../../../store';
import { selectIsBoardShown } from '../../../../../shared/navigation/selectIsBoardShown';

type Params = {
  readonly workspaceId: WorkspaceId;
};

export const useBoardMotionKey = ({ workspaceId }: Params): string | null => {
  const viewPrefs = useSessionViewPrefs(workspaceId);
  const selectedProjectIds = useSelectedProjectIds({ workspaceId });
  const isShown = useAppStore((state) => selectIsBoardShown({ state }));
  const isReading = useAppStore((state) => state.unplacedSessions.size > 0);
  return useMemo(
    () =>
      isShown ? JSON.stringify([workspaceId, viewPrefs, selectedProjectIds, isReading]) : null,
    [isReading, isShown, selectedProjectIds, viewPrefs, workspaceId],
  );
};
