import { listTurnEventEntriesForAgent } from '@goodboy/db';
import type { AgentId, TurnEvent } from '@goodboy/types';
import { tauriDatabase } from '../../../shared/lib/db';
import type { GetFn } from '../../slice-types';
import { flushTurnEvents } from './buffer';
import { mergeTranscript } from './mergeTranscript';

type Params = {
  readonly get: GetFn;
  readonly agentId: AgentId;
};

export const fullTranscriptOf = async ({
  get,
  agentId,
}: Params): Promise<ReadonlyArray<TurnEvent>> => {
  flushTurnEvents();
  const { transcripts, transcriptGaps } = get();
  const held = transcripts[agentId];
  if (held !== undefined && transcriptGaps[agentId] === undefined) {
    return held;
  }
  const stored = await listTurnEventEntriesForAgent({ db: tauriDatabase, agentId });
  flushTurnEvents();
  return mergeTranscript({ stored, live: get().transcripts[agentId] ?? [] });
};
