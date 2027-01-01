import { CHECK_STATE } from '../../slices/notifications/errorRecovery';
import type { Database } from '@goodboy/db';
import { autoChildRoutingOf } from '../../../features/auto/autoChildRoutingOf';
import { invokeAgentList } from '../../../features/workflows/workflows';
import { lookupDeliveryRun, listLiveRunIds } from '../../../features/chat/turn';
import {
  repoDefaultBaseBranch,
  worktreeCommitRange,
  worktreeDiffRange,
  worktreeRemoteHead,
  worktreeSnapshot,
  worktreeBranch,
  worktreeStatus,
} from '../../../features/worktree/worktree';
import { worktreeDiffFromMergeBase } from '../../../features/worktree/worktreeDiffFromMergeBase';
import { useAppStore, type AppStore } from '../../store';
import { announceSessionFact } from '../../../shared/lib/dataChanged/announceSessionFact';
import { withAgentPicks } from '../../slices/agents/runState/withAgentPicks';
import { sessionReads } from '../state-writes/sessionReads';
import { createAutoRuntime, type AutoRuntime } from './createAutoRuntime';
import { createRealAutoPorts } from './createRealAutoPorts';
import { makeRefreshSessionArtifacts } from './makeRefreshSessionArtifacts';
import type { RefreshSessionArtifactsParams } from './ports';
import { createAutoScheduler } from './scheduler';
import type { SleepParams } from './startDeliveredTurn';

const realSleep = ({ ms }: SleepParams): Promise<void> =>
  new Promise((resolve) => {
    setTimeout(resolve, ms);
  });

export type MakeAutoRuntimeParams = Readonly<{
  db: Database;
  getState: () => AppStore;
  sleep?: (params: SleepParams) => Promise<void>;
  watchPolls?: number;
  announceArtifacts?: (params: RefreshSessionArtifactsParams) => Promise<void>;
}>;

const announceNowhere = async (): Promise<void> => undefined;

export const makeAutoRuntime = ({
  db,
  getState,
  sleep = realSleep,
  watchPolls,
  announceArtifacts = announceNowhere,
}: MakeAutoRuntimeParams): AutoRuntime => {
  const holder: { runtime: AutoRuntime | null } = { runtime: null };
  const ports = createRealAutoPorts({
    db,
    getState,
    sendTurn: (input) => getState().sendTurn(input),
    cancelTurnConfirmed: (params) => getState().cancelTurnConfirmed(params),
    loadSessionMounts: (params) => getState().loadSessionMounts(params),
    refreshAgents: async ({ sessionId }) => {
      const agents = await invokeAgentList(sessionId);
      useAppStore.setState((state) => ({
        sessionPhaseRuns: { ...state.sessionPhaseRuns, [sessionId]: agents },
      }));
    },
    noteAgentMoved: ({ sessionId, delegation }) => {
      sessionReads.picks({ sessionId });
      const picks = new Map([[delegation.childAgentId, autoChildRoutingOf({ delegation })]]);
      useAppStore.setState((state) => withAgentPicks({ state, sessionId, picks }));
      announceSessionFact({ kind: 'run-state', sessionId });
    },
    refreshSessionArtifacts: makeRefreshSessionArtifacts({
      get: getState,
      set: useAppStore.setState,
      announce: announceArtifacts,
    }),
    lookupDeliveryRun,
    worktreeSnapshot,
    worktreeDiffRange,
    worktreeDiffFromMergeBase,
    worktreeCommitRange,
    repoDefaultBaseBranch,
    worktreeStatus: ({ worktreePath, baseBranch }) => worktreeStatus({ worktreePath, baseBranch }),
    worktreeBranch,
    worktreeRemoteHead,
    listLiveRunIds,
    isPlanApprovalRequired: () => true,
    sleep,
    nowMs: Date.now,
    newId: () => crypto.randomUUID(),
  });
  const scheduler = createAutoScheduler({ db, ownerId: crypto.randomUUID(), now: Date.now });
  holder.runtime = createAutoRuntime({
    ctx: { db, scheduler, ports, now: Date.now },
    sleep,
    ...(watchPolls === undefined ? {} : { watchPolls }),
    onError: (error) => {
      void getState().reportError({
        recovery: CHECK_STATE,
        title: 'The Lead hit a problem',
        error,
      });
    },
  });
  return holder.runtime;
};
