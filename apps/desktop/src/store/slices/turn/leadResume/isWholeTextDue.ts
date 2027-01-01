import type { AgentId } from '@goodboy/types';
import { fullTranscriptOf } from '../../transcripts/fullTranscriptOf';
import type { GetFn } from '../types';
import { isMemoryShortenedSince } from './isMemoryShortenedSince';

type Params = {
  readonly get: GetFn;
  readonly agentId: AgentId;
};

export const isWholeTextDue = async ({ get, agentId }: Params): Promise<boolean> => {
  const isShortened = isMemoryShortenedSince({ events: get().transcripts[agentId] ?? [] });
  if (isShortened !== null) {
    return isShortened;
  }
  const events = await fullTranscriptOf({ get, agentId });
  return isMemoryShortenedSince({ events }) === true;
};
