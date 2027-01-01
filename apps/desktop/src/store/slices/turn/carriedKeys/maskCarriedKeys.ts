import type { AgentId, ProviderId } from '@goodboy/types';
import { keysIn } from '../../../../shared/utils/carriedKeys/keysIn';
import { maskKeyValues } from '../../../../shared/utils/carriedKeys/maskKeyValues';
import { fullTranscriptOf } from '../../transcripts/fullTranscriptOf';
import type { GetFn } from '../types';
import { keysSentTo } from './keysSentTo';

type Sent = {
  readonly system: string;
  readonly message: string;
  readonly body: string;
};

type Params<Text extends Sent> = {
  readonly get: GetFn;
  readonly agentId: AgentId;
  readonly provider: ProviderId;
  readonly model: string;
  readonly saidNow: string;
  readonly sent: Text;
};

export const maskCarriedKeys = async <Text extends Sent>({
  get,
  agentId,
  provider,
  model,
  saidNow,
  sent,
}: Params<Text>): Promise<Text> => {
  const keys = keysIn({ text: [sent.system, sent.message, sent.body].join('\n') });
  if (keys.length === 0) {
    return sent;
  }
  const events = await fullTranscriptOf({ get, agentId }).catch((error: unknown) => {
    console.warn('reading which keys a provider already has failed', error);
    return get().transcripts[agentId] ?? [];
  });
  const known = new Set([...keysSentTo({ events, provider, model }), ...keysIn({ text: saidNow })]);
  const hidden = keys.filter((key) => !known.has(key));
  return {
    ...sent,
    system: maskKeyValues({ text: sent.system, keys: hidden }),
    message: maskKeyValues({ text: sent.message, keys: hidden }),
    body: maskKeyValues({ text: sent.body, keys: hidden }),
  };
};
