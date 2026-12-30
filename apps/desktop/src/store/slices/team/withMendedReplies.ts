import type { WorkspaceId } from '@goodboy/types';
import type { TeamRights } from '../../../features/team/rows/teamSnapshot';
import type { TeamState } from './state';
import { withoutKeyRefusals } from './withoutKeyRefusals';

type Params = Pick<TeamState, 'teamReplies'> & {
  readonly workspaceId: WorkspaceId;
  readonly before: TeamRights | null;
  readonly after: TeamRights;
};

export const withMendedReplies = ({
  teamReplies,
  workspaceId,
  before,
  after,
}: Params): Partial<Pick<TeamState, 'teamReplies'>> =>
  after.canReply === true && before?.canReply !== true
    ? { teamReplies: withoutKeyRefusals({ teamReplies, workspaceId }) }
    : {};
