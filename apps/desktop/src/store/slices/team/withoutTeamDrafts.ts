import type { WorkspaceId } from '@goodboy/types';
import type { TeamState } from './state';
import { withoutWorkspaceKeys } from './withoutWorkspaceKeys';

type TeamDrafts = Pick<TeamState, 'teamReplies' | 'teamReactions'>;

type Params = {
  readonly state: TeamDrafts;
  readonly workspaceId: WorkspaceId;
};

export const withoutTeamDrafts = ({ state, workspaceId }: Params): TeamDrafts => ({
  teamReplies: withoutWorkspaceKeys({ record: state.teamReplies, workspaceId }),
  teamReactions: withoutWorkspaceKeys({ record: state.teamReactions, workspaceId }),
});
