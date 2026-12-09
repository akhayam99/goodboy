import { useEffect, useState } from 'react';
import { useAppStore } from '../../../../../../store';
import { resolveEnglishGoalSlug } from '../../../../../../store/slices/sessions/englishSlug/resolveEnglishGoalSlug';

type Params = {
  readonly goal: string;
  readonly taskId: string;
};

export const useEnglishPreviewSlug = ({ goal, taskId }: Params): boolean => {
  const [settledGoal, setSettledGoal] = useState<string | null>(null);

  useEffect(() => {
    let isCurrent = true;
    const deps = { set: useAppStore.setState, get: useAppStore.getState, sessionId: null, goal };
    void Promise.all([
      resolveEnglishGoalSlug({ ...deps, taskIdentifiers: [] }),
      resolveEnglishGoalSlug({ ...deps, taskIdentifiers: [taskId] }),
    ]).then(() => {
      if (isCurrent) {
        setSettledGoal(goal);
      }
    });
    return () => {
      isCurrent = false;
    };
  }, [goal, taskId]);

  return settledGoal === goal;
};
