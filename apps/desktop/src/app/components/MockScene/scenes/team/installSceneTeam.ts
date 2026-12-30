import type { TeamChannelRead, TeamMark, TeamPerson, WorkspaceId } from '@goodboy/types';
import type { SlackUser } from '../../../../../features/integrations/slack/client';
import type {
  TeamChannel,
  TeamReach,
  TeamThreadFailure,
} from '../../../../../features/team/rows/teamSnapshot';
import { useAppStore } from '../../../../../store';
import type { TeamFailure } from '../../../../../store/slices/team/state';
import { teamFeedOf } from '../../../../../store/slices/team/teamFeedOf';

type Params = {
  readonly workspaceId: WorkspaceId;
  readonly person: TeamPerson;
  readonly people: ReadonlyArray<SlackUser>;
  readonly channels: ReadonlyArray<TeamChannel>;
  readonly threadFailures?: ReadonlyArray<TeamThreadFailure>;
  readonly reach?: Partial<TeamReach>;
  readonly channelReads: ReadonlyArray<TeamChannelRead>;
  readonly marks?: ReadonlyArray<TeamMark>;
  readonly failure?: TeamFailure | null;
};

type KeptParams = {
  readonly marks: ReadonlyArray<TeamMark>;
};

type MarkParams = Pick<TeamMark, 'channelId' | 'threadTs' | 'kind' | 'lastTs' | 'until'>;

const PUBLIC_REACH: TeamReach = {
  rights: {
    canReadPrivate: false,
    canReadDirect: false,
    canReadGroupTalks: false,
    canReadMyGroups: false,
    canReply: true,
    canReact: true,
  },
  keyTurn: 1,
  myGroupIds: [],
  talksRead: { done: 0, total: 0 },
};

export const installSceneTeam = ({
  workspaceId,
  person,
  people,
  channels,
  threadFailures = [],
  reach,
  channelReads,
  marks: firstMarks = [],
  failure = null,
}: Params): void => {
  const put = ({ marks }: KeptParams): void =>
    useAppStore.setState((state) => {
      const previous = state.teamFeeds[workspaceId] ?? null;
      const feed = teamFeedOf({
        workspaceId,
        person,
        channels: previous?.channels ?? channels,
        threadFailures,
        reach: { ...PUBLIC_REACH, ...reach },
        kept: { marks, channelReads, agentWrites: [] },
        now: Date.now(),
        previous,
      });
      return { teamFeeds: { ...state.teamFeeds, [workspaceId]: feed } };
    });
  const marksNow = (): ReadonlyArray<TeamMark> =>
    useAppStore.getState().teamFeeds[workspaceId]?.marks ?? [];
  const withMark = ({
    channelId,
    threadTs,
    kind,
    lastTs,
    until,
  }: MarkParams): ReadonlyArray<TeamMark> => {
    const id = `${channelId}:${threadTs}:${kind}`;
    const now = Date.now();
    return [
      ...marksNow().filter((known) => known.id !== id),
      { id, channelId, threadTs, kind, lastTs, until, createdAt: now, updatedAt: now },
    ];
  };

  useAppStore.setState({
    teamFeeds: {},
    teamFailures: failure === null ? {} : { [workspaceId]: failure },
    teamReplies: {},
    teamAsides: {},
    teamReactions: {},
    slackUsers: { [workspaceId]: people },
    refreshSlackUsers: async () => undefined,
    markTeamRow: async ({ channelId, threadTs, kind, lastTs, ...rest }) => {
      const before = marksNow();
      const until = 'until' in rest ? rest.until : null;
      put({ marks: withMark({ channelId, threadTs, kind, lastTs, until }) });
      return {
        isOk: true,
        value: { person, channelId, threadTs, kind, pressedAt: Date.now(), before },
      };
    },
    undoTeamMark: async ({ press }) => {
      put({ marks: press.before });
      return true;
    },
    seeTeamRow: async ({ channelId, threadTs, lastTs }) =>
      put({ marks: withMark({ channelId, threadTs, kind: 'seen', lastTs, until: null }) }),
  });
  put({ marks: firstMarks });
};
