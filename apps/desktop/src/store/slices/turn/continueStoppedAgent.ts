import type { Agent, AgentId, SessionId } from '@goodboy/types';
import { isRunReadOnlyIn } from '../../../features/workflows/isRunReadOnlyIn';
import { READ_ONLY_RUN_MESSAGE } from '../../../features/workflows/orchestratorCopy';
import { persistOrchestrationStop } from '../workflows/orchestrateNextStep';
import { sessionById } from '../sessions/sessionIndex';
import { autoRetryRouteOf } from './autoRetryRouteOf';
import { resumeAfterRestart } from './resumeAfterRestart';
import { withStepBoundary } from './kickoff';
import { throwIfRefused } from './refusal/throwIfRefused';
import type { GetFn, SetFn } from './types';

const CONTINUE_STOPPED_MESSAGE = 'Continue from where you stopped.';

type Params = Readonly<{
  sessionId: SessionId;
  agentId: AgentId;
}>;

type ReleaseParams = Readonly<{
  set: SetFn;
  get: GetFn;
  sessionId: SessionId;
  agent: Agent | undefined;
}>;

const releaseOperatorStop = async ({ set, get, sessionId, agent }: ReleaseParams) => {
  const workflowRunId = agent?.workflowRunId ?? null;
  if (workflowRunId === null) {
    return;
  }
  const run = sessionById(get().sessions, sessionId)?.workflowRuns.find(
    (candidate) => candidate.id === workflowRunId,
  );
  if (run?.orchestrationStop?.kind !== 'operator') {
    return;
  }
  if (run.orchestrationStop.wasAutoRun === true) {
    await get().setWorkflowRunAutoRun(sessionId, workflowRunId, true);
    return;
  }
  await persistOrchestrationStop({ set, sessionId, workflowRunId, stop: null });
};

export const continueStoppedAgent = (set: SetFn, get: GetFn) => {
  return async ({ sessionId, agentId }: Params): Promise<void> => {
    const runs = get().sessionPhaseRuns[sessionId] ?? [];
    const owner = runs.find((candidate) => candidate.id === agentId);
    if (
      isRunReadOnlyIn({ sessions: get().sessions, sessionId, workflowRunId: owner?.workflowRunId })
    ) {
      throw new Error(READ_ONLY_RUN_MESSAGE);
    }
    const autoRoute = autoRetryRouteOf({
      views: get().autoTreeViews[sessionId] ?? [],
      runs,
      agentId,
    });
    if (autoRoute !== null) {
      throwIfRefused({
        result: await get().sendTurn({
          sessionId,
          agentId: autoRoute.rootAgentId,
          content: autoRoute.message,
          origin: 'operator',
          rowOrigin: 'continue',
        }),
      });
      return;
    }
    const agent = runs.find((candidate) => candidate.id === agentId);
    if (agent?.stoppedBy === 'app') {
      const result = await resumeAfterRestart({ get, sessionId, agentId, reason: 'restart' });
      if (result !== 'unresumable') {
        return;
      }
    }
    let release: Promise<unknown> | null = null;
    const releaseOnce = (): Promise<unknown> => {
      release ??= releaseOperatorStop({ set, get, sessionId, agent }).then(
        () => null,
        (error: unknown) => error,
      );
      return release;
    };
    const result = await get().sendTurn({
      sessionId,
      agentId,
      content: withStepBoundary({ agent, text: CONTINUE_STOPPED_MESSAGE }),
      origin: 'operator',
      rowOrigin: 'continue',
      onStarted: () => {
        void releaseOnce();
      },
    });
    if (release === null && result.isLaneQueued !== true && result.isAlreadySent !== true) {
      throwIfRefused({ result });
      return;
    }
    const failure = await releaseOnce();
    if (failure !== null) {
      throw failure;
    }
  };
};
