import type { SliceDeps } from '../../slice-types';
import type { TeamAsk } from './state';
import { teamThreadKeyOf } from './teamThreadKeyOf';
import type { TeamThreadParams } from './types';

const ASK_LIVES_MS = 60_000;

export const takeTeamAsk = ({ set, get }: SliceDeps) => {
  return (thread: TeamThreadParams): TeamAsk | null => {
    const { workspaceId } = thread;
    const ask = get().teamAsks[workspaceId];
    if (ask === undefined || ask.key !== teamThreadKeyOf(thread)) {
      return null;
    }
    set((state) => {
      const { [workspaceId]: _taken, ...teamAsks } = state.teamAsks;
      return { teamAsks };
    });
    return Date.now() - ask.askedAt > ASK_LIVES_MS ? null : ask;
  };
};
