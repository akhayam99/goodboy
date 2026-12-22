import { CHECK_STATE } from '../notifications/errorRecovery';
import type { HistoryPlanArgs, HistoryRebasePlan } from '@goodboy/types';
import { formatError } from '@goodboy/ui';
import {
  discardHistoryCopy,
  predictHistoryPlan,
  readRebasePlan,
  tryHistoryPlan,
} from '../../../features/history/historyEngine';
import { rebaseConflictMessageOf } from '../../../features/history/rebaseConflictLine';
import { predictedConflictOf } from './predictedConflictOf';
import { assertCleanTree } from './assertCleanTree';
import { DirtyTreeError } from './DirtyTreeError';
import { historyTargetOf } from './historyTargetOf';
import { identityOf, identityChange } from './historyIdentity';
import { isHistoryRunActive } from './isHistoryRunActive';
import { reportHistoryStop } from './reportHistoryStop';
import { setHistoryRun } from './setHistoryRun';
import type { GetFn, HistoryStop, RebaseBranchInput, RebaseBranchOutcome, SetFn } from './types';

type PlanParams = {
  readonly worktreePath: string;
  readonly rebase: HistoryRebasePlan;
};

export const rebasePlanArgs = ({ worktreePath, rebase }: PlanParams): HistoryPlanArgs => ({
  worktreePath,
  base: rebase.mergeBase,
  head: rebase.head,
  steps: rebase.commits.map((commit) => ({ sha: commit.sha, verb: 'pick' as const })),
  onto: rebase.onto,
});

type ConflictParams = {
  readonly files: ReadonlyArray<string>;
  readonly sha: string | null;
  readonly isHook: boolean;
};

export const rebaseBranch = (set: SetFn, get: GetFn) => {
  return async ({
    sessionId,
    mountId,
    ontoBranch,
    batchId,
  }: RebaseBranchInput): Promise<RebaseBranchOutcome> => {
    const target = historyTargetOf({ get, sessionId, mountId });
    const identity = identityOf({ target });
    const origin = 'rebase' as const;
    const stopWith = async (stop: HistoryStop): Promise<RebaseBranchOutcome> => {
      setHistoryRun({ set, sessionId, mountId, origin, patch: { phase: 'stopped', stop } });
      await reportHistoryStop({ get, set, target, origin, stop, planId: null });
      return 'stopped';
    };
    const isBlocked = (): boolean => {
      const current = get().historyRuns[mountId];
      return (
        current !== undefined &&
        (isHistoryRunActive({ phase: current.phase }) ||
          current.phase === 'choosing' ||
          current.phase === 'set-aside' ||
          current.phase === 'restore-conflict')
      );
    };
    if (isBlocked()) {
      return 'busy';
    }
    try {
      await assertCleanTree({
        worktreePath: target.worktreePath,
        baseBranch: target.baseBranch,
        canCarryDirty: true,
      });
    } catch (error) {
      if (error instanceof DirtyTreeError) {
        return stopWith({ reason: 'dirty', message: error.message, files: [], sha: null });
      }
      throw error;
    }
    if (isBlocked()) {
      return 'busy';
    }
    setHistoryRun({
      set,
      sessionId,
      mountId,
      origin,
      patch: {
        phase: 'predicting',
        stop: null,
        result: null,
        agentId: null,
        planId: null,
        progress: null,
        backupRef: null,
        applied: null,
        commitCount: null,
        pendingMove: undefined,
        dirtyChoice: undefined,
        savedStash: undefined,
        rebaseConflict: undefined,
        carriedCount: 0,
        startedAt: Date.now(),
        batchId: batchId ?? null,
      },
    });
    let requestRun = get().historyRuns[mountId];
    const rebase = await readRebasePlan({
      worktreePath: target.worktreePath,
      baseBranch: ontoBranch ?? target.baseBranch,
      fetches: true,
    }).catch((error: unknown) => formatError(error));
    const changeDuringFetch = identityChange({ get, sessionId, mountId, identity });
    const runNow = get().historyRuns[mountId];
    if (runNow !== requestRun || changeDuringFetch !== null) {
      if (runNow === undefined || runNow.phase !== 'predicting') {
        return 'stopped';
      }
      return stopWith({
        reason: 'failed',
        message:
          changeDuringFetch ??
          'The branch changed while the rebase was prepared. Nothing was changed.',
        files: [],
        sha: null,
      });
    }
    if (typeof rebase === 'string') {
      return stopWith({ reason: 'failed', message: rebase, files: [], sha: null });
    }
    if (rebase.setAside !== undefined && rebase.setAside !== null) {
      setHistoryRun({
        set,
        sessionId,
        mountId,
        origin,
        patch: {
          phase: 'set-aside',
          savedStash: { sha: rebase.setAside, identity, expectedHead: rebase.head, files: [] },
        },
      });
      return 'stopped';
    }
    void get().recordSessionEvent({
      sessionId,
      kind: 'rebase_requested',
      payload: {
        mountId,
        projectId: target.projectId,
        projectName: target.projectName,
        worktreePath: target.worktreePath,
        branch: target.baseBranch ?? rebase.ontoRef,
        behind: rebase.behind,
        ...(batchId !== undefined && { batchId }),
      },
    });
    const plan = rebasePlanArgs({ worktreePath: target.worktreePath, rebase });
    setHistoryRun({ set, sessionId, mountId, origin, patch: { commitCount: plan.steps.length } });
    requestRun = get().historyRuns[mountId];
    const prediction = await predictHistoryPlan(plan).catch(() => null);
    if (get().historyRuns[mountId] !== requestRun) {
      return 'stopped';
    }
    const conflictWith = ({ files, sha, isHook }: ConflictParams): Promise<RebaseBranchOutcome> => {
      const baseBranch = target.baseBranch ?? rebase.ontoRef;
      setHistoryRun({
        set,
        sessionId,
        mountId,
        origin,
        patch: {
          rebaseConflict: {
            ontoRef: rebase.ontoRef,
            baseBranch,
            head: rebase.head,
            autoAgentId: null,
          },
        },
      });
      return stopWith({
        reason: isHook ? 'hook' : 'conflict',
        message: rebaseConflictMessageOf({ files, baseBranch, isHook }),
        files,
        sha,
        head: rebase.head,
      }).then((outcome) => (outcome === 'stopped' ? 'conflict' : outcome));
    };
    const predicted = predictedConflictOf({ prediction });
    if (predicted !== null) {
      return conflictWith({ files: predicted.files, sha: predicted.sha, isHook: false });
    }
    setHistoryRun({ set, sessionId, mountId, origin, patch: { phase: 'trying' } });
    requestRun = get().historyRuns[mountId];
    const trial = await tryHistoryPlan(plan).catch((error: unknown) => formatError(error));
    if (get().historyRuns[mountId] !== requestRun) {
      return 'stopped';
    }
    if (typeof trial === 'string') {
      return stopWith({
        reason: 'failed',
        message: trial,
        files: [],
        sha: null,
        head: rebase.head,
      });
    }
    if (trial.stop !== null) {
      if (trial.copyPath !== null) {
        await discardHistoryCopy({
          worktreePath: target.worktreePath,
          copyPath: trial.copyPath,
        }).catch((error: unknown) =>
          get().reportError({
            recovery: CHECK_STATE,
            title: "Couldn't remove the rebase copy",
            error,
            sessionId,
          }),
        );
      }
      return conflictWith({
        files: trial.stop.files,
        sha: trial.stop.sha,
        isHook: trial.stop.kind === 'hook',
      });
    }
    if (trial.head === null) {
      return stopWith({
        reason: 'failed',
        message: 'The rebase on the copy made no result. Nothing was changed.',
        files: [],
        sha: null,
        head: rebase.head,
      });
    }
    if (trial.check?.isPassed === false) {
      return stopWith({
        reason: 'unverified',
        message: `The rebase on the copy did not match the branch: ${trial.check.problems.join(' ')} Nothing was changed.`,
        files: trial.check.unexpectedFiles,
        sha: null,
      });
    }
    const applied = await get().applyHistoryRewrite({
      sessionId,
      mountId,
      origin,
      planId: null,
      newHead: trial.head,
      expectedHead: plan.head,
      map: trial.map,
      shouldPush: true,
      byAgent: false,
      identity: identityOf({ target }),
    });
    return applied === 'stopped' || applied === 'busy' ? applied : 'rebased';
  };
};
