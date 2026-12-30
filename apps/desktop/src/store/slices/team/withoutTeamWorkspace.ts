import type { WorkspaceId } from '@goodboy/types';
import type { TeamState } from './state';
import { withoutTeamDrafts } from './withoutTeamDrafts';
import { withoutWorkspaceKeys } from './withoutWorkspaceKeys';

type TeamWorkspaceState = Omit<TeamState, 'teamCameAt'>;

type Params = {
  readonly state: TeamWorkspaceState;
  readonly workspaceId: WorkspaceId;
};

export const withoutTeamWorkspace = ({ state, workspaceId }: Params): TeamWorkspaceState => ({
  teamFeeds: withoutWorkspaceKeys({ record: state.teamFeeds, workspaceId }),
  teamFailures: withoutWorkspaceKeys({ record: state.teamFailures, workspaceId }),
  teamLooks: withoutWorkspaceKeys({ record: state.teamLooks, workspaceId }),
  teamOnScreen: withoutWorkspaceKeys({ record: state.teamOnScreen, workspaceId }),
  ...withoutTeamDrafts({ state, workspaceId }),
});
