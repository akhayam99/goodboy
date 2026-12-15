import type { AgentId, SessionId } from '@goodboy/types';
import type { ActionEnv } from '../../actions/types';
import { continueAgent } from '../../companion/actions/continueAgent';
import { decidePorts } from '../../companion/actions/decidePorts';
import { stopAgent } from '../../companion/actions/stopAgent';
import { agentStateOf } from '../../companion/actions/targets';
import type { StepOutcome } from '../stepOutcome';
import { decideBaseOf, outcomeOfHandler } from './decideShim';

type Params = {
  readonly env: ActionEnv;
  readonly sessionId: SessionId;
  readonly agentId: AgentId;
  readonly kind: 'stopAgent' | 'continueAgent';
};

export const stopOrContinueAgent = async ({
  env,
  sessionId,
  agentId,
  kind,
}: Params): Promise<StepOutcome> => {
  const state = env.getState();
  const base = decideBaseOf({ state, sessionId, kind });
  if (base === null) {
    return { isOk: false, reason: "That session isn't available." };
  }
  const seenState = agentStateOf({ store: state, sessionId, agentId });
  const result =
    kind === 'stopAgent'
      ? await stopAgent({
          action: { ...base, kind, agentId, seenState },
          getStore: env.getState,
          ports: decidePorts,
        })
      : await continueAgent({
          action: { ...base, kind, agentId, seenState },
          getStore: env.getState,
          ports: decidePorts,
        });
  return outcomeOfHandler({ result, touched: [{ kind: 'agent', id: agentId }] });
};
