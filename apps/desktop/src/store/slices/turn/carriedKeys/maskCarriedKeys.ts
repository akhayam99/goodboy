import type { AgentId, AutoTreeId, ProviderId } from '@goodboy/types';
import { keysIn } from '../../../../shared/utils/carriedKeys/keysIn';
import { maskKeyValues } from '../../../../shared/utils/carriedKeys/maskKeyValues';
import { fullTranscriptOf } from '../../transcripts/fullTranscriptOf';
import type { GetFn } from '../types';
import { keyIdOf } from './keyIdOf';
import { keysSentTo } from './keysSentTo';

type Sent = {
  readonly system: string;
  readonly message: string;
  readonly body: string;
};

type WhoParams = {
  readonly get: GetFn;
  readonly agentId: AgentId;
  readonly treeId: AutoTreeId | null;
  readonly isLead: boolean;
  readonly provider: ProviderId;
  readonly model: string;
};

type Params<Text extends Sent> = WhoParams & {
  readonly saidNow: string;
  readonly sent: Text;
};

const HIDDEN_NOTE =
  'Goodboy hid a key or a password here, shown as [redacted], because it was given to another provider. If you need it, ask the person to type it in your chat.';

const readKnownKeys = async ({
  get,
  agentId,
  treeId,
  isLead,
  provider,
  model,
}: WhoParams): Promise<ReadonlySet<string>> => {
  if (treeId !== null || isLead) {
    const { readTreeKeys } = await import('./readTreeKeys');
    return readTreeKeys({ get, agentId, treeId, provider, model });
  }
  return keysSentTo({ events: await fullTranscriptOf({ get, agentId }), provider, model });
};

export const maskCarriedKeys = async <Text extends Sent>({
  saidNow,
  sent,
  ...who
}: Params<Text>): Promise<Text> => {
  const keys = keysIn({ text: [sent.system, sent.message, sent.body].join('\n') });
  if (keys.length === 0) {
    return sent;
  }
  const { get, agentId, treeId, isLead, provider, model } = who;
  const sentBefore = await readKnownKeys(who).catch((error: unknown) => {
    console.warn('reading which keys a provider already has failed', error);
    return keysSentTo({
      events: get().transcripts[agentId] ?? [],
      provider,
      model,
      isPartial: true,
    });
  });
  const known = new Set(
    [...sentBefore, ...keysIn({ text: saidNow })].map((text) => keyIdOf({ text })),
  );
  const hidden = keys.filter((key) => !known.has(keyIdOf({ text: key })));
  if (hidden.length === 0) {
    return sent;
  }
  const note = treeId !== null || isLead ? `\n\n${HIDDEN_NOTE}` : '';
  return {
    ...sent,
    system: maskKeyValues({ text: sent.system, keys: hidden }),
    message: `${maskKeyValues({ text: sent.message, keys: hidden })}${note}`,
    body: `${maskKeyValues({ text: sent.body, keys: hidden })}${note}`,
  };
};
