import type { ActionTarget } from '@goodboy/core/permissions';
import { acpAgentIdOf } from '@goodboy/core/providers';
import type { AgentId, ProviderRunId, SessionId } from '@goodboy/types';
import { askReader } from '../../../shared/platform/askReader';
import { onceLimitsOf, type OnceLimitsState } from './onceLimitsOf';

type Params = ActionTarget & {
  readonly state: OnceLimitsState;
  readonly sessionId: SessionId;
  readonly agentId: AgentId | null;
  readonly runId: ProviderRunId;
};

export const onceGrantFor = ({
  state,
  sessionId,
  agentId,
  runId,
  toolName,
  input,
}: Params): string | null => {
  const { isNameOnly } = onceLimitsOf({ state, sessionId, agentId, runId });
  const model = agentId === null ? undefined : state.runRouting[agentId]?.[runId]?.model;
  return askReader().onceGrantOf({
    toolName,
    input,
    nameOnlyAgent: isNameOnly ? acpAgentIdOf({ model: model ?? '' }) : null,
  });
};
