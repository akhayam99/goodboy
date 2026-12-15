import type { AgentId, SessionId } from '@goodboy/types';
import type { ActionEnv } from '../../actions/types';
import { decidePorts } from '../../companion/actions/decidePorts';
import { sendToAgent } from '../../companion/actions/sendToAgent';
import type { StepOutcome } from '../stepOutcome';
import { decideBaseOf, outcomeOfHandler } from './decideShim';
import { SEEN_CHANGED } from './seenChanged';

type Params = {
  readonly env: ActionEnv;
  readonly sessionId: SessionId;
  readonly agentId: AgentId;
  readonly text: string;
  readonly seenVersion: string | null;
  readonly key: string | undefined;
};

export const sendVoiceMessage = async ({
  env,
  sessionId,
  agentId,
  text,
  seenVersion,
  key,
}: Params): Promise<StepOutcome> => {
  if (seenVersion === null) {
    return { isOk: false, reason: SEEN_CHANGED };
  }
  const base = decideBaseOf({ state: env.getState(), sessionId, key });
  if (base === null) {
    return { isOk: false, reason: "That session isn't available." };
  }
  const result = await sendToAgent({
    action: { ...base, kind: 'sendToAgent', agentId, seenVersion, text },
    getStore: env.getState,
    ports: decidePorts,
  });
  return outcomeOfHandler({ result, touched: [{ kind: 'agent', id: agentId }] });
};
