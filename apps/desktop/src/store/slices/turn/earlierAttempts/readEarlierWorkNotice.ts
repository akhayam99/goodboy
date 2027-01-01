import { listTurnEventEntriesForAgent } from '@goodboy/db';
import type { AgentId, ProviderRunId } from '@goodboy/types';
import { tauriDatabase } from '../../../../shared/lib/db';
import { flushTurnEvents } from '../../transcripts/buffer';
import { mergeTranscript } from '../../transcripts/mergeTranscript';
import type { GetFn } from '../types';
import { earlierWorkNotice } from './earlierWorkNotice';
import { earlierWorkOf } from './earlierWorkOf';

type Params = Readonly<{
  get: GetFn;
  agentId: AgentId;
  runId: ProviderRunId;
  isTextReplayed: boolean;
  workingDir: string;
}>;

export const readEarlierWorkNotice = async ({
  get,
  agentId,
  runId,
  isTextReplayed,
  workingDir,
}: Params): Promise<string | null> => {
  flushTurnEvents();
  const stored = await listTurnEventEntriesForAgent({ db: tauriDatabase, agentId }).catch(
    (error: unknown) => {
      console.warn('read the earlier work of a retried turn failed', error);
      return null;
    },
  );
  const held = get().transcripts[agentId] ?? [];
  const events = stored === null ? held : mergeTranscript({ stored, live: held });
  const work = earlierWorkOf({ events, runId, workingDir });
  if (work === null) {
    return null;
  }
  return earlierWorkNotice({
    work,
    workingDir,
    isTextReplayed,
  });
};
