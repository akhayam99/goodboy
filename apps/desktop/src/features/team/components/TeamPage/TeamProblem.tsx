import type { WorkspaceId } from '@goodboy/types';
import { Notice } from '@goodboy/ui';
import type { TeamFailure } from '../../../../store/slices/team/state';
import { teamFailureOf } from '../../rows/teamFailureOf';
import type { TeamChannel } from '../../rows/teamSnapshot';
import { TeamConnect } from './TeamConnect';

type Props = {
  readonly workspaceId: WorkspaceId;
  readonly failure: TeamFailure | null;
  readonly channels: ReadonlyArray<TeamChannel>;
};

type SharedParams = Pick<Props, 'channels'>;

const TITLES = {
  mac: "Your key couldn't be read on this Mac",
  away: "Slack doesn't answer",
} as const satisfies Readonly<Record<Exclude<TeamFailure, 'key'>, string>>;

const keyFailureOf = ({ channels }: SharedParams): TeamFailure | null => {
  const [first = null, ...others] = new Set(
    channels.map(({ failure }) => (failure === null ? null : teamFailureOf({ kind: failure }))),
  );
  return others.length > 0 || first === 'away' ? null : first;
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
      title={TITLES[shown]}
      body="A new try starts every minute."
    />
  );
};
