import type { SliceDeps } from '../../slice-types';
import { teamThreadKeyOf } from './teamThreadKeyOf';
import type { TeamTurnParams } from './types';

export const dropTeamTurn = ({ set }: Pick<SliceDeps, 'set'>) => {
  return ({ turn, ...thread }: TeamTurnParams): void => {
    const key = teamThreadKeyOf(thread);
    set((state) => ({
      teamChats: {
        ...state.teamChats,
        [key]: (state.teamChats[key] ?? []).filter(({ id }) => id !== turn.id),
      },
    }));
  };
};
