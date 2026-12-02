import {
  classifyWorkflowChain,
  findReusableAgent,
  isAgentStatusHalted,
  runsForWorkflowRun,
} from '@goodboy/core/workflows';
import { formatError } from '@goodboy/ui';
import type { SessionId, WorkflowRunId } from '@goodboy/types';
import { isRunReadOnly } from '../../../features/workflows/isRunReadOnly';
import { composeStepBoundary } from '../turn/kickoff';
import type { GetFn } from './types';
import { sessionById } from '../sessions/sessionIndex';
import { mountBlockedAgentIdOf } from './runMount/mountBlockedAgentIdOf';

type Params = {
  readonly sessionId: SessionId;
  readonly workflowRunId: WorkflowRunId;
};

const recoveryPrompt = ({
  agentId,
}: {
  readonly agentId: Parameters<typeof composeStepBoundary>[0];
}): string =>
  [
    'Check whether this workflow step is complete.',
    'If your last message asked the operator a question, repeat it and wait for the answer.',
    'If work remains, finish it. If the work is complete, briefly confirm the result.',
    composeStepBoundary(agentId),
  ].join('\n');

export const recoverStuckStep = (get: GetFn) => {
  return async ({ sessionId, workflowRunId }: Params): Promise<void> => {
    try {
      const session = sessionById(get().sessions, sessionId);
      if (session == null) {
        return;
      }
      const run = session.workflowRuns.find((candidate) => candidate.id === workflowRunId);
      if (run == null || run.discardedAt != null || isRunReadOnly({ run })) {
        return;
      }
      const workflows = [
        ...(get().phaseTemplates[session.workspaceId] ?? []),
        ...(get().sessionWorkflows?.[sessionId] ?? []),
      ];
      const workflow = workflows.find((candidate) => candidate.id === run.workflowId);
      if (workflow == null) {
        return;
      }
      const agents = runsForWorkflowRun(get().sessionPhaseRuns[sessionId] ?? [], workflowRunId);
      const chain = classifyWorkflowChain(workflow, agents);
      if (chain.kind !== 'blocked') {
        return;
      }
      const agent = findReusableAgent(agents, chain.failedStep.id);
      if (agent == null || !isAgentStatusHalted({ status: agent.status })) {
        return;
      }
      if (mountBlockedAgentIdOf({ state: get(), sessionId, workflowRunId }) === agent.id) {
        return;
      }
      const turn = get().agentTurnState[agent.id];
      if (turn?.kind === 'running' || turn?.kind === 'starting') {
        return;
      }
      await get().sendTurn({
        sessionId,
        agentId: agent.id,
        content: recoveryPrompt({ agentId: agent.id }),
        origin: 'workflow',
      });
    } catch (error) {
      void get().emitNotification({
        kind: 'error',
        severity: 'warning',
        title: "Couldn't check the blocked step",
        body: `${formatError(error)}. You can still skip this step.`,
        sessionId,
      });
    }
  };
};
