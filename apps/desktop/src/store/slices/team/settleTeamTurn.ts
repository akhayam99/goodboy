import type { SliceDeps } from '../../slice-types';
import { teamThreadKeyOf } from './teamThreadKeyOf';
import type { TeamTurnParams } from './types';

export const settleTeamTurn = ({ set, get }: SliceDeps) => {
  return ({ turn, ...thread }: TeamTurnParams): boolean => {
    const key = teamThreadKeyOf(thread);
    const turns = get().teamChats[key] ?? [];
    if (!turns.some(({ id }) => id === turn.id)) {
      return false;
    }
    set((state) => ({
      teamChats: {
        ...state.teamChats,
        [key]: turns.map((item) => (item.id === turn.id ? turn : item)),
      },
    }));
    return true;
  };
};
