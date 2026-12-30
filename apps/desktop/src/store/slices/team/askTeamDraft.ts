import type { SliceDeps } from '../../slice-types';
import { teamThreadKeyOf } from './teamThreadKeyOf';
import type { AskTeamDraftParams } from './types';

export const askTeamDraft = ({ set }: Pick<SliceDeps, 'set'>) => {
  return ({ workspaceId, channelId, threadTs, goal }: AskTeamDraftParams): void => {
    const key = teamThreadKeyOf({ workspaceId, channelId, threadTs });
    set((state) => ({
      teamAsks: { ...state.teamAsks, [workspaceId]: { key, goal, askedAt: Date.now() } },
    }));
  };
};
