import type { TeamChatTurn } from './teamChatTypes';

type Params = { readonly turn: Pick<TeamChatTurn, 'status' | 'look'> };

export const isTurnTold = ({ turn: { status, look } }: Params): boolean =>
  status === 'done' && look?.stage !== 'offered';
