import type { AgentId, SessionId } from '@goodboy/types';
import type { AnsweredAsk } from '../../../features/permissions/askBatchOf';
import { onceGrantFor } from './onceGrantFor';
import type { OnceLimitsState } from './onceLimitsOf';

type Params = {
  readonly state: OnceLimitsState;
  readonly sessionId: SessionId;
  readonly agentId: AgentId | null;
  readonly held: ReadonlyArray<AnsweredAsk>;
};

export const heldOnceAllowsOf = ({
  state,
  sessionId,
  agentId,
  held,
}: Params): ReadonlyArray<string> =>
  held
    .filter((ask) => ask.decision === 'allow' && ask.scope === 'once')
    .flatMap(
      ({ toolName, input, runId }) =>
        onceGrantFor({ state, sessionId, agentId, runId, toolName, input }) ?? [],
    );
