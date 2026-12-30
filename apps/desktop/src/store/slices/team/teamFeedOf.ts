import type { TeamPerson, WorkspaceId } from '@goodboy/types';
import { teamReadingOf } from '../../../features/team/rows/teamReadingOf';
import { teamRowsOf } from '../../../features/team/rows/teamRowsOf';
import { teamWaitingOf } from '../../../features/team/rows/teamWaitingOf';
import type {
  TeamChannel,
  TeamReach,
  TeamThreadFailure,
} from '../../../features/team/rows/teamSnapshot';
import { keptTeamRows } from './keptTeamRows';
import type { TeamFeed, TeamKept, TeamWaiting } from './state';

type Params = {
  readonly workspaceId: WorkspaceId;
  readonly person: TeamPerson;
  readonly reach: TeamReach;
  readonly channels: ReadonlyArray<TeamChannel>;
  readonly threadFailures: ReadonlyArray<TeamThreadFailure>;
  readonly kept: TeamKept;
  readonly now: number;
  readonly previous: TeamFeed | null;
};

type WaitingParams = {
  readonly previous: TeamFeed | null;
  readonly next: TeamWaiting | null;
};

const NO_ROWS: TeamFeed['rows'] = [];

const keptWaiting = ({ previous, next }: WaitingParams): TeamWaiting | null => {
  const before = previous?.waiting ?? null;
  const isSame =
    before !== null &&
    next !== null &&
    before.count === next.count &&
    before.hasNew === next.hasNew;
  return isSame ? before : next;
};

export const teamFeedOf = ({
  workspaceId,
  person,
  reach,
  channels,
  threadFailures,
  kept: { marks, channelReads, agentWrites },
  now,
  previous,
}: Params): TeamFeed => {
  const { userId } = person;
  const rows = keptTeamRows({
    previous: previous?.rows ?? NO_ROWS,
    next: teamRowsOf({
      workspaceId,
      snapshot: { userId, channels, myGroupIds: reach.myGroupIds },
      marks,
      channelReads,
      agentWrites,
      now,
    }),
  });
  const waiting = keptWaiting({
    previous,
    next: teamReadingOf({ channels }).isOver ? teamWaitingOf({ rows }) : null,
  });
  return {
    person,
    reach,
    channels,
    threadFailures,
    marks,
    channelReads,
    agentWrites,
    rows,
    waiting,
  };
};
