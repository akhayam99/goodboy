import { useEffect, useMemo } from 'react';
import type { OpenQuestion } from '@goodboy/types';
import { useAppStore, useSessionOpenQuestions } from '../../../../store';
import { READ_FAILED } from '../../../../store/slices/notifications/errorRecovery';
import { useMountRows } from '../../../../shared/hooks/useMountRows';
import type { BranchWork, BranchWorkParams } from '../../../branch/branchWorkTab';
import { branchGroupKeyOfMount, branchGroupsOf, type BranchGroup } from '../../branchGroupsOf';
import { branchWorkCountsOf } from '../../branchWorkCountsOf';
import { currentMountIdOf } from '../../currentMountIdOf';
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
  const views = useAppStore((state) => state.sessionMounts[sessionId]);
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
  const isLeadsLoaded = useAppStore((state) => state.autoTreeViews[sessionId] !== undefined);
  const loadAutoTrees = useAppStore((state) => state.loadAutoTrees);
  const reportError = useAppStore((state) => state.reportError);
  useEffect(() => {
    if (isLeadsLoaded) {
      return;
    }
    loadAutoTrees({ sessionId }).catch((error: unknown) => {
      void reportError({
        recovery: READ_FAILED,
        title: "Couldn't read the runs",
        error,
        sessionId,
      });
    });
  }, [isLeadsLoaded, loadAutoTrees, reportError, sessionId]);
  const mounts = useMemo(
    () => mountGroups.flatMap((group) => [...group.rows, ...group.finishedRows]),
    [mountGroups],
  );
  const shownMountId =
    mountId === null || views === undefined
      ? mountId
      : (currentMountIdOf({ mountId, mounts: views }) ?? mountId);
  const groupKey =
    shownMountId === null ? null : branchGroupKeyOfMount({ mountId: shownMountId, mounts });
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
