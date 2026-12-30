import type { WorkspaceId } from '@goodboy/types';
import type { TeamReach } from '../../../features/team/rows/teamSnapshot';
import type { TeamState } from './state';
import { withoutKeyRefusals } from './withoutKeyRefusals';

type Params = Pick<TeamState, 'teamReplies'> & {
  readonly workspaceId: WorkspaceId;
  readonly before: TeamReach | null;
  readonly after: TeamReach;
};

export const withMendedReplies = ({
  teamReplies,
  workspaceId,
  before,
  after,
}: Params): Partial<Pick<TeamState, 'teamReplies'>> => {
  const isAnotherKey = before !== null && before.keyTurn !== after.keyTurn;
  const canReplyNow = after.rights.canReply === true && before?.rights.canReply !== true;
  return isAnotherKey || canReplyNow
    ? { teamReplies: withoutKeyRefusals({ teamReplies, workspaceId }) }
    : {};
};
