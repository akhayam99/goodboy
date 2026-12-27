import { listLeadSpeech } from '@goodboy/db/lead-speech';
import type { AgentId } from '@goodboy/types';
import { tauriDatabase } from '../../../shared/lib/db';
import type { LeadSpeech } from './workTypes';

type Params = {
  readonly agentIds: ReadonlyArray<AgentId>;
};

export const readLeadSpeeches = async ({
  agentIds,
}: Params): Promise<ReadonlyMap<AgentId, LeadSpeech>> => {
  const byAgent = await listLeadSpeech({ db: tauriDatabase, agentIds });
  return new Map(
    [...byAgent].map(([agentId, spoken]) => [agentId, { ...spoken, missing: 'gone' }]),
  );
};
