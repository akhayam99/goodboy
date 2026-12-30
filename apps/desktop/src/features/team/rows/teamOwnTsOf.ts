import { newestMessageOf } from './newestMessageOf';
import type { TeamThreadView } from './teamRowTypes';

type Params = {
  readonly thread: TeamThreadView;
};

export const teamOwnTsOf = ({ thread }: Params): string | null =>
  newestMessageOf({
    thread,
    isWanted: ({ message }) => message.author === 'me' || message.hasMyReaction,
  })?.ts ?? null;
