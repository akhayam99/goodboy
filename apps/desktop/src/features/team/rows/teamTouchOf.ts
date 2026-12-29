import { newestMessageOf } from './newestMessageOf';
import type { TeamThreadView } from './teamRowTypes';

type Params = {
  readonly thread: TeamThreadView;
};

export const teamTouchOf = ({ thread }: Params): string | null =>
  newestMessageOf({
    thread,
    isWanted: ({ message }) => message.author === 'me' || message.hasMyAnswer,
  })?.ts ?? null;
