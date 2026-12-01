import { useEffect, useMemo } from 'react';
import type { OpenQuestion } from '@goodboy/types';
import { useAppStore, useSessionOpenQuestions } from '../../../../store';
import { useMountRows } from '../../../../shared/hooks/useMountRows';
import type { BranchWork, BranchWorkParams } from '../../../branch/branchWorkTab';
import { branchGroupKeyOfMount, branchGroupsOf, type BranchGroup } from '../../branchGroupsOf';
import { branchWorkCountsOf } from '../../branchWorkCountsOf';
import { useSessionRuns } from '../useSessionRuns';

export type BranchWorkView = Readonly<{
  groupKey: string | null;
  mountPath: string | null;
  runs: BranchGroup | null;
  questions: ReadonlyArray<OpenQuestion>;
}>;

export const useBranchWork = ({
  session,
  mountId,
  mountPath,
}: BranchWorkParams): BranchWork<BranchWorkView> => {
  const sessionId = session.id;
  const runs = useSessionRuns({ session });
  const mountGroups = useMountRows({ sessionId });
  const questions = useSessionOpenQuestions(sessionId);
  const isQuestionsLoaded = useAppStore(
    (state) => state.sessionOpenQuestions[sessionId] !== undefined,
  );
  const loadSessionOpenQuestions = useAppStore((state) => state.loadSessionOpenQuestions);
  useEffect(() => {
    if (isQuestionsLoaded) {
      return;
    }
    void loadSessionOpenQuestions(sessionId);
  }, [isQuestionsLoaded, loadSessionOpenQuestions, sessionId]);
  const mounts = useMemo(
    () => mountGroups.flatMap((group) => [...group.rows, ...group.finishedRows]),
    [mountGroups],
  );
  const groupKey = mountId === null ? null : branchGroupKeyOfMount({ mountId, mounts });
  const runGroup = useMemo(
    () =>
      groupKey === null
        ? null
        : (branchGroupsOf({ runs, mounts }).find((group) => group.key === groupKey) ?? null),
    [groupKey, mounts, runs],
  );
  const counts = useMemo(() => branchWorkCountsOf({ runs: runGroup }), [runGroup]);
  return {
    counts,
    view: { groupKey, mountPath, runs: runGroup, questions },
  };
};
