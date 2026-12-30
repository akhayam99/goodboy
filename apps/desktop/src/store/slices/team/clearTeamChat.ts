import type { SliceDeps } from '../../slice-types';
import { teamThreadKeyOf } from './teamThreadKeyOf';
import type { TeamThreadParams } from './types';

export const clearTeamChat = ({ set }: Pick<SliceDeps, 'set'>) => {
  return (thread: TeamThreadParams): void => {
    const cleared = teamThreadKeyOf(thread);
    set((state) => {
      const { [cleared]: _, ...teamChats } = state.teamChats;
      return { teamChats };
    });
  };
};
