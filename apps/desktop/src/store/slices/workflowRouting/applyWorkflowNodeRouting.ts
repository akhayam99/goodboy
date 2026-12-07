import type {
  AgentId,
  SessionId,
  WorkflowRoutingDecision,
  WorkflowRoutingLock,
  WorkflowTaskProfile,
} from '@goodboy/types';
import { invokeWorkflowNodeRoutingUpdate } from '../../../features/workflows/workflows';
import type { SetFn } from '../../slice-types';

type Params = {
  readonly set: SetFn;
  readonly sessionId: SessionId;
  readonly id: AgentId;
  readonly lock: WorkflowRoutingLock | null;
  readonly decision: WorkflowRoutingDecision;
  readonly taskProfile: WorkflowTaskProfile | null;
};

export const applyWorkflowNodeRouting = async ({
  set,
  sessionId,
  id,
  lock,
  decision,
  taskProfile,
}: Params): Promise<void> => {
  const pick = decision.selected;
  const provider = pick.provider;
  const effort = pick.effort;
  await invokeWorkflowNodeRoutingUpdate({
    nodeKind: 'agent',
    id,
    routingLock: lock,
    routingDecision: decision,
    taskProfile,
    providerOverride: provider,
    modelOverride: pick.model,
    effort,
  });
  const agentEffort = effort === null ? {} : { effort };
  set((state) => ({
    sessionPhaseRuns: {
      ...state.sessionPhaseRuns,
      [sessionId]: (state.sessionPhaseRuns[sessionId] ?? []).map((agent) =>
        agent.id === id
          ? {
              ...agent,
              routingLock: lock,
              routingDecision: decision,
              taskProfile,
              providerOverride: provider,
              modelOverride: pick.model,
              ...agentEffort,
            }
          : agent,
      ),
    },
    agentProviderOverride: { ...state.agentProviderOverride, [id]: provider },
    agentModelOverride: { ...state.agentModelOverride, [id]: pick.model },
    ...(effort !== null && {
      agentEffortOverride: { ...state.agentEffortOverride, [id]: effort },
    }),
  }));
};
