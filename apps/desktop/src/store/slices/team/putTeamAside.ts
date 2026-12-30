import type { SliceDeps } from '../../slice-types';
import { NO_TEAM_ASIDE } from './NO_TEAM_ASIDE';
import { teamThreadKeyOf } from './teamThreadKeyOf';
import type { PutTeamAsideParams } from './types';

export const putTeamAside = ({ set }: Pick<SliceDeps, 'set'>) => {
  return ({ workspaceId, channelId, threadTs, ...change }: PutTeamAsideParams): void => {
    const key = teamThreadKeyOf({ workspaceId, channelId, threadTs });
    set(({ teamAsides }) => ({
      teamAsides: { ...teamAsides, [key]: { ...(teamAsides[key] ?? NO_TEAM_ASIDE), ...change } },
    }));
  };
};
