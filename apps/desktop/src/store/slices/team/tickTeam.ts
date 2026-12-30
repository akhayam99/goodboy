import type { SliceDeps } from '../../slice-types';
import { changeTeamFeed } from './changeTeamFeed';
import type { TickTeamParams } from './types';

export const tickTeam = ({ set, get }: SliceDeps) => {
  return async ({ workspaceId, now }: TickTeamParams): Promise<void> => {
    if (get().teamFeeds[workspaceId] === undefined) {
      return;
    }
    changeTeamFeed({ set, workspaceId, now });
  };
};
