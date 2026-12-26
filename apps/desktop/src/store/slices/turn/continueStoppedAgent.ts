import type { AgentId, SessionId } from '@goodboy/types';
import { isRunReadOnlyIn } from '../../../features/workflows/isRunReadOnlyIn';
import { READ_ONLY_RUN_MESSAGE } from '../../../features/workflows/orchestratorCopy';
import { autoRetryRouteOf } from './autoRetryRouteOf';
import { resumeAfterRestart } from './resumeAfterRestart';
import { withStepBoundary } from './kickoff';
import { leadContinueMessageOf } from './continueLead/leadContinueMessageOf';
import { throwIfRefused } from './refusal/throwIfRefused';
import type { GetFn } from './types';

const CONTINUE_STOPPED_MESSAGE = 'Continue from where you stopped.';

type Params = Readonly<{
  sessionId: SessionId;
  agentId: AgentId;
}>;

export const continueStoppedAgent = (get: GetFn) => {
  return async ({ sessionId, agentId }: Params): Promise<void> => {
    const runs = get().sessionPhaseRuns[sessionId] ?? [];
    const agent = runs.find((candidate) => candidate.id === agentId);
    if (isRunReadOnlyIn({ sessions: get().sessions, sessionId, agent })) {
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
    if (agent?.stoppedBy === 'app') {
      const result = await resumeAfterRestart({ get, sessionId, agentId, reason: 'restart' });
      if (result !== 'unresumable') {
        return;
      }
    }
    const isLead = (get().autoTreeViews[sessionId] ?? []).some(
      (view) => view.tree.rootAgentId === agentId,
    );
    if (isLead) {
      await get().loadAutoTrees({ sessionId });
    }
    const text = leadContinueMessageOf({
      views: get().autoTreeViews[sessionId] ?? [],
      agentId,
      text: CONTINUE_STOPPED_MESSAGE,
    });
    const result = await get().sendTurn({
      sessionId,
      agentId,
      content: withStepBoundary({ agent, text }),
      origin: 'operator',
      rowOrigin: 'continue',
    });
    if (result.isLaneQueued !== true && result.isAlreadySent !== true) {
      throwIfRefused({ result });
    }
  };
};
