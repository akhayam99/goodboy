import type { WorkspaceId } from '@goodboy/types';
import { Notice } from '@goodboy/ui';
import type { TeamFailure } from '../../../../store/slices/team/state';
import { isTeamKeyKind } from '../../rows/isTeamKeyKind';
import type { TeamChannel } from '../../rows/teamSnapshot';
import { TeamConnect } from './TeamConnect';

type Props = {
  readonly workspaceId: WorkspaceId;
  readonly failure: TeamFailure | null;
  readonly channels: ReadonlyArray<TeamChannel>;
};

export const TeamProblem = ({ workspaceId, failure, channels }: Props) => {
  const isKeyRefused =
    failure === 'key' ||
    (channels.length > 0 && channels.every(({ failure: kind }) => isTeamKeyKind({ kind })));
  if (isKeyRefused) {
    return <TeamConnect workspaceId={workspaceId} isAgain />;
  }
  if (failure === null) {
    return null;
  }
  return (
    <Notice
      tone="warning"
      placement="inline"
      role="status"
      title="Slack doesn't answer"
      body="Goodboy tries again every minute."
    />
  );
};
