import type { WorkspaceId } from '@goodboy/types';
import { Notice } from '@goodboy/ui';
import { computerWord } from '../../../../shared/platform/computerWord';
import type { TeamFailure } from '../../../../store/slices/team/state';
import { keyFailureOf } from '../../rows/keyFailureOf';
import type { TeamChannel } from '../../rows/teamSnapshot';
import { TeamConnect } from './TeamConnect';

type Props = {
  readonly workspaceId: WorkspaceId;
  readonly failure: TeamFailure | null;
  readonly channels: ReadonlyArray<TeamChannel>;
};

export const TeamProblem = ({ workspaceId, failure, channels }: Props) => {
  const shown = keyFailureOf({ channels }) ?? failure;
  if (failure === 'key' || shown === 'key') {
    return <TeamConnect workspaceId={workspaceId} isAgain />;
  }
  if (shown === null) {
    return null;
  }
  return (
    <Notice
      tone="warning"
      placement="inline"
      role="status"
      title={
        shown === 'mac'
          ? `Your key couldn't be read on this ${computerWord()}`
          : "Slack doesn't answer"
      }
      body="A new try starts every minute."
    />
  );
};
