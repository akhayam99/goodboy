import type { AgentId, TurnEvent } from '@goodboy/types';
import { fullTranscriptOf } from '../../transcripts/fullTranscriptOf';
import type { GetFn } from '../types';
import { hasHeldLess } from './hasHeldLess';
import { isMemoryShortenedSince } from './isMemoryShortenedSince';

type Params = {
  readonly get: GetFn;
  readonly agentId: AgentId;
};

type EventsParams = {
  readonly events: ReadonlyArray<TurnEvent>;
};

const isDueOf = ({ events }: EventsParams): boolean =>
  isMemoryShortenedSince({ events }) === true || hasHeldLess({ events });

export const isWholeTextDue = async ({ get, agentId }: Params): Promise<boolean> => {
  const events = get().transcripts[agentId] ?? [];
  return isMemoryShortenedSince({ events }) === null
    ? isDueOf({ events: await fullTranscriptOf({ get, agentId }) })
    : isDueOf({ events });
};
