import type { SliceDeps } from '../../slice-types';
import { teamThreadKeyOf } from './teamThreadKeyOf';
import type { TeamTurnParams } from './types';

const MAX_TURNS = 20;

export const beginTeamTurn = ({ set, get }: SliceDeps) => {
  return ({ turn, ...thread }: TeamTurnParams): boolean => {
    const key = teamThreadKeyOf(thread);
    const turns = get().teamChats[key] ?? [];
    if (turns.some(({ status }) => status === 'running')) {
      return false;
    }
    const kept = turns.filter(
      ({ status, look }) => status === 'done' || (look !== null && look.account !== null),
    );
    set((state) => ({
      teamChats: { ...state.teamChats, [key]: [...kept, turn].slice(-MAX_TURNS) },
    }));
    return true;
  };
};
