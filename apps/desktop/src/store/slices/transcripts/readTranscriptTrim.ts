import { hasTrimmedTranscript } from '@goodboy/db/transcripts';
import type { AgentId } from '@goodboy/types';
import { tauriDatabase } from '../../../shared/lib/db';

type Params = {
  readonly agentId: AgentId;
};

export const readTranscriptTrim = ({ agentId }: Params): Promise<boolean> =>
  hasTrimmedTranscript({ db: tauriDatabase, agentId, now: Date.now() });
