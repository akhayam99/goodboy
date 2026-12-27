import { listLeadSpeechEvents } from '@goodboy/db/lead-speech';
import type { AgentId } from '@goodboy/types';
import { tauriDatabase } from '../../../shared/lib/db';
import { leadSpeechOf } from './leadSpeechOf';
import type { LeadSpeech } from './workTypes';

type Params = {
  readonly agentIds: ReadonlyArray<AgentId>;
};

export const readLeadSpeeches = async ({
  agentIds,
}: Params): Promise<ReadonlyMap<AgentId, LeadSpeech>> => {
  const byAgent = await listLeadSpeechEvents({ db: tauriDatabase, agentIds });
  return new Map(
    [...byAgent].map(([agentId, events]) => [agentId, leadSpeechOf({ events, missing: 'gone' })]),
  );
};
