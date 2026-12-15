import type { AgentId, SessionId } from '@goodboy/types';
import type { ActionEnv } from '../../actions/types';
import { decidePorts } from '../../companion/actions/decidePorts';
import { sendSequenceOf } from '../../companion/actions/sendSequence';
import { sendToAgent } from '../../companion/actions/sendToAgent';
import type { StepOutcome } from '../stepOutcome';
import { decideBaseOf, outcomeOfHandler } from './decideShim';

type Params = {
  readonly env: ActionEnv;
  readonly sessionId: SessionId;
  readonly agentId: AgentId;
  readonly text: string;
};

export const sendVoiceMessage = async ({
  env,
  sessionId,
  agentId,
  text,
}: Params): Promise<StepOutcome> => {
  const base = decideBaseOf({ state: env.getState(), sessionId, kind: 'sendToAgent' });
  if (base === null) {
    return { isOk: false, reason: "That session isn't available." };
  }
  const result = await sendToAgent({
    action: {
      ...base,
      kind: 'sendToAgent',
      agentId,
      seenVersion: sendSequenceOf({ agentId }),
      text,
    },
    getStore: env.getState,
    ports: decidePorts,
  });
  return outcomeOfHandler({ result, touched: [{ kind: 'agent', id: agentId }] });
};
