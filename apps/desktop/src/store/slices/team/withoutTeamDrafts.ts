import type { WorkspaceId } from '@goodboy/types';
import type { TeamState } from './state';
import { withoutWorkspaceKeys } from './withoutWorkspaceKeys';

type TeamDrafts = Pick<
  TeamState,
  'teamReplies' | 'teamReactions' | 'teamChats' | 'teamAsides' | 'teamTasks' | 'teamAsks'
>;

type Params = {
  readonly state: TeamDrafts;
  readonly workspaceId: WorkspaceId;
};

export const withoutTeamDrafts = ({ state, workspaceId }: Params): TeamDrafts => ({
  teamReplies: withoutWorkspaceKeys({ record: state.teamReplies, workspaceId }),
  teamReactions: withoutWorkspaceKeys({ record: state.teamReactions, workspaceId }),
  teamChats: withoutWorkspaceKeys({ record: state.teamChats, workspaceId }),
  teamAsides: withoutWorkspaceKeys({ record: state.teamAsides, workspaceId }),
  teamTasks: withoutWorkspaceKeys({ record: state.teamTasks, workspaceId }),
  teamAsks: withoutWorkspaceKeys({ record: state.teamAsks, workspaceId }),
});
