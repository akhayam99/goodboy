import type { AgentId, SessionId } from '@goodboy/types';
import type { ActionEnv } from '../../actions/types';
import { continueAgent } from '../../companion/actions/continueAgent';
import { decidePorts } from '../../companion/actions/decidePorts';
import { stopAgent } from '../../companion/actions/stopAgent';
import type { AgentState } from '../../companion/contract/projections';
import type { StepOutcome } from '../stepOutcome';
import { decideBaseOf, outcomeOfHandler } from './decideShim';
import { SEEN_CHANGED } from './seenChanged';

type Params = {
  readonly env: ActionEnv;
  readonly sessionId: SessionId;
  readonly agentId: AgentId;
  readonly kind: 'stopAgent' | 'continueAgent';
  readonly seenState: string | null;
  readonly key: string | undefined;
};

const AGENT_STATES: ReadonlyArray<AgentState> = ['running', 'waiting', 'stopped', 'done', 'failed'];

export const stopOrContinueAgent = async ({
  env,
  sessionId,
  agentId,
  kind,
  seenState,
  key,
}: Params): Promise<StepOutcome> => {
  const seen = AGENT_STATES.find((state) => state === seenState);
  if (seen === undefined) {
    return { isOk: false, reason: SEEN_CHANGED };
  }
  const base = decideBaseOf({ state: env.getState(), sessionId, key });
  if (base === null) {
    return { isOk: false, reason: "That session isn't available." };
  }
  const result =
    kind === 'stopAgent'
      ? await stopAgent({
          action: { ...base, kind, agentId, seenState: seen },
          getStore: env.getState,
          ports: decidePorts,
        })
      : await continueAgent({
          action: { ...base, kind, agentId, seenState: seen },
          getStore: env.getState,
          ports: decidePorts,
        });
  return outcomeOfHandler({ result, touched: [{ kind: 'agent', id: agentId }] });
};
