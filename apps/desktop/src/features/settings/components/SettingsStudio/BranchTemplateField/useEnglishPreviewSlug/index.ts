import { useEffect, useState } from 'react';
import type { WorkspaceId } from '@goodboy/types';
import { useAppStore } from '../../../../../../store';
import { resolveEnglishGoalSlug } from '../../../../../../store/slices/sessions/englishSlug/resolveEnglishGoalSlug';

type Params = {
  readonly workspaceId: WorkspaceId;
  readonly goal: string;
  readonly taskId: string;
};

const settledKeyOf = ({ goal, taskId }: Pick<Params, 'goal' | 'taskId'>): string =>
  JSON.stringify([goal, taskId]);

export const useEnglishPreviewSlug = ({ workspaceId, goal, taskId }: Params): boolean => {
  const [settledKey, setSettledKey] = useState<string | null>(null);

  useEffect(() => {
    let isCurrent = true;
    const deps = {
      set: useAppStore.setState,
      get: useAppStore.getState,
      sessionId: null,
      workspaceId,
      goal,
    };
    void Promise.all([
      resolveEnglishGoalSlug({ ...deps, taskIdentifiers: [] }),
      resolveEnglishGoalSlug({ ...deps, taskIdentifiers: [taskId] }),
    ]).then(() => {
      if (isCurrent) {
        setSettledKey(settledKeyOf({ goal, taskId }));
      }
    });
    return () => {
      isCurrent = false;
    };
  }, [workspaceId, goal, taskId]);

  return settledKey === settledKeyOf({ goal, taskId });
};
