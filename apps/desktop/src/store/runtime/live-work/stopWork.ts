import { CHECK_STATE } from '../../slices/notifications/errorRecovery';
import type { AgentId, ProviderRunId } from '@goodboy/types';
import { cancelTurn } from '../../../features/chat/turn';
import type { AppStore } from '../../store';
import type { EndedRunIdsState } from '../../slices/session-view/settle/endedRunIdsOf';
import { awaitRunStopped } from '../../slices/agents/awaitRunStopped';
import { cancelledRunIds } from '../../slices/sessions/sessionMutators';
import type { CancelTurnReason } from '../../slices/turn/cancelCurrentTurn';
import { cancelTurnStartWindow } from '../../slices/turn/turnStartWindow';
import { NO_KEPT_RUNS, endedWaitingRunsOf } from './endedWaitingRunsOf';
import { NO_LEADS, stopLeadsAtWork } from './stopLeadsAtWork';
import { stopPlanOf, type StopWorkScope } from './stopPlanOf';

export type StopWorkResult = Readonly<{
  stopped: number;
  stillRunning: number;
  stoppedAgentIds: ReadonlyArray<AgentId>;
}>;

export type StopWorkState = Pick<
  AppStore,
  'sessions' | 'sessionPhaseRuns' | 'agentTurnState' | 'cancelTurnConfirmed' | 'reportError'
> &
  EndedRunIdsState;

type Params = Readonly<{
  getState: () => StopWorkState;
  scope: StopWorkScope;
  reason: CancelTurnReason;
}>;

type OrphanCancelParams = Readonly<{
  runId: ProviderRunId;
}>;

const cancelOrphanRun = async ({ runId }: OrphanCancelParams): Promise<boolean> => {
  cancelledRunIds.add(runId);
  let isCancelSent = true;
  try {
    await cancelTurn(runId);
  } catch {
    isCancelSent = false;
  }
  const hasStopped = await awaitRunStopped({ runId }).catch(() => false);
  if (!hasStopped && !isCancelSent) {
    cancelledRunIds.delete(runId);
  }
  return hasStopped;
};

export const stopWork = async ({ getState, scope, reason }: Params): Promise<StopWorkResult> => {
  const isLeavingEverything = reason === 'leave' && scope.kind === 'all';
  const keptRuns = isLeavingEverything
    ? await endedWaitingRunsOf({ state: getState() })
    : NO_KEPT_RUNS;
  const isReported = reason === 'user' || reason === 'leave';
  const leads =
    scope.kind === 'session' && isReported
      ? await stopLeadsAtWork({ getState, sessionId: scope.sessionId })
      : NO_LEADS;
  const plan = stopPlanOf({ state: getState(), scope, keptRuns });
  const { orphanRunIds, startingAgentIds } = plan;
  const targets = plan.targets.filter((target) => !leads.memberIds.has(target.agent.id));
  for (const agentId of startingAgentIds) {
    cancelTurnStartWindow({ agentId });
  }
  const [settled, orphanOutcomes] = await Promise.all([
    Promise.allSettled(
      targets.map((target) =>
        getState().cancelTurnConfirmed({
          sessionId: target.sessionId,
          agentId: target.agent.id,
          reason,
        }),
      ),
    ),
    Promise.all(orphanRunIds.map((runId) => cancelOrphanRun({ runId }))),
  ]);
  let stopped = leads.stopped;
  const stoppedAgentIds: AgentId[] = [...leads.stoppedLeadIds];
  let stillRunning =
    leads.stillRunning + orphanOutcomes.filter((isCancelled) => !isCancelled).length;
  for (const [index, outcome] of settled.entries()) {
    const target = targets[index];
    if (outcome.status === 'rejected') {
      stillRunning += 1;
      if (isReported) {
        void getState().reportError({
          recovery: CHECK_STATE,
          title: "Couldn't stop the agent",
          error: outcome.reason,
          sessionId: target?.sessionId,
        });
      }
      continue;
    }
    if (outcome.value.outcome !== 'exited') {
      stillRunning += 1;
      continue;
    }
    if (target?.wasLive === true) {
      stopped += 1;
      stoppedAgentIds.push(target.agent.id);
    }
  }
  return { stopped, stillRunning, stoppedAgentIds };
};
