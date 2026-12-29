import type { TeamAgentWrite, TeamChannelRead, TeamMark, WorkspaceId } from '@goodboy/types';
import { isTeamRowNew } from './isTeamRowNew';
import { isTeamTalkChannel } from './isTeamTalkChannel';
import { newestTsOf } from './newestTsOf';
import { teamAgentRepliesOf } from './teamAgentRepliesOf';
import { teamFetchedTsOf } from './teamFetchedTsOf';
import { teamMarksByThread } from './teamMarksByThread';
import { teamOwnReadOf } from './teamOwnReadOf';
import { teamOwnTsOf } from './teamOwnTsOf';
import { teamPlaceOf } from './teamPlaceOf';
import { teamReadUpToOf } from './teamReadUpToOf';
import { teamReasonOf } from './teamReasonOf';
import type {
  TeamAgentReplies,
  TeamRow,
  TeamThreadMarks,
  TeamThreadMessage,
  TeamThreadView,
} from './teamRowTypes';
import type { TeamChannel, TeamSnapshot } from './teamSnapshot';
import { teamSpeakerOf } from './teamSpeakerOf';
import { teamStartTsOf } from './teamStartTsOf';
import { teamThreadsOf } from './teamThreadsOf';
import { teamTouchOf } from './teamTouchOf';
import { TEAM_TALK } from './TEAM_TALK';

type Params = {
  readonly workspaceId: WorkspaceId;
  readonly snapshot: Pick<TeamSnapshot, 'userId' | 'channels' | 'myGroupIds'>;
  readonly marks: ReadonlyArray<TeamMark>;
  readonly channelReads: ReadonlyArray<TeamChannelRead>;
  readonly agentWrites: ReadonlyArray<TeamAgentWrite>;
  readonly now: number;
};

type RowParams = Pick<Params, 'workspaceId' | 'now'> & {
  readonly userId: string;
  readonly myGroupIds: ReadonlyArray<string>;
  readonly channel: TeamChannel;
  readonly thread: TeamThreadView;
  readonly marks: TeamThreadMarks;
  readonly startTs: string;
  readonly agentReplies: TeamAgentReplies;
};

type KindParams = {
  readonly channel: TeamChannel;
  readonly repliesCount: number;
};

type OrderParams = {
  readonly rows: ReadonlyArray<TeamRow>;
};

const PLACE_ORDER = { forYou: 0, later: 1, channel: 2 } as const satisfies Record<
  TeamRow['place'],
  number
>;

const teamRowKindOf = ({ channel, repliesCount }: KindParams): TeamRow['kind'] => {
  if (isTeamTalkChannel({ channel })) {
    return 'direct';
  }
  return repliesCount > 0 ? 'thread' : 'message';
};

const teamRowOf = ({
  workspaceId,
  now,
  userId,
  myGroupIds,
  channel,
  thread,
  marks,
  startTs,
  agentReplies,
}: RowParams): ReadonlyArray<TeamRow> => {
  const isWholeTalk = thread.threadTs === TEAM_TALK;
  const opening = isWholeTalk ? thread.messages.at(-1) : thread.messages[0];
  if (opening === undefined) {
    return [];
  }
  const readUpToTs = teamReadUpToOf({
    thread,
    marks,
    channelReadTs: channel.lastReadTs,
    startTs,
    agentReplies,
  });
  const reason = teamReasonOf({ channel, thread, userId, myGroupIds });
  const placed = teamPlaceOf({
    thread,
    marks,
    reason,
    touchTs: teamTouchOf({ thread }),
    readUpToTs,
    now,
  });
  const caller: TeamThreadMessage | undefined = thread.messages.find(
    (message) => message.ts === placed.reasonTs,
  );
  const repliesCount = isWholeTalk
    ? 0
    : Math.max(
        thread.head?.replyCount ?? 0,
        thread.messages.filter((message) => message.ts !== thread.threadTs).length,
      );
  return [
    {
      ...placed,
      workspaceId,
      channelId: channel.channelId,
      threadTs: thread.threadTs,
      kind: teamRowKindOf({ channel, repliesCount }),
      reasonText: caller?.text ?? null,
      until: placed.place === 'later' ? (marks.later?.until ?? null) : null,
      person: teamSpeakerOf({ channel, thread, message: caller ?? opening }),
      title: opening.text,
      titleFiles: opening.fileNames,
      repliesCount,
      lastTs:
        newestTsOf({
          times: [thread.messages.at(-1)?.ts, thread.head?.latestReplyTs],
        }) ?? thread.threadTs,
      fetchedTs: teamFetchedTsOf({ thread, repliesReadTo: channel.repliesReadTo }),
      readUpToTs,
      readInSlackTs: teamOwnReadOf({ lastReadTs: thread.lastReadTs, agentReplies }),
      ownTs: teamOwnTsOf({ thread }),
      isNew: isTeamRowNew({ thread, readUpToTs, now }),
      hasPeople: thread.messages.some((message) => message.author !== 'robot'),
      isTitleMine: opening.author === 'me',
      isFound: channel.isFound,
    },
  ];
};

const inOrder = ({ rows }: OrderParams): ReadonlyArray<TeamRow> =>
  [...rows].sort((left, right) => {
    const places = PLACE_ORDER[left.place] - PLACE_ORDER[right.place];
    if (places !== 0) {
      return places;
    }
    if (left.place === 'later' && left.until !== right.until) {
      return (left.until ?? 0) - (right.until ?? 0);
    }
    if (left.place === 'channel' && left.isNew !== right.isNew) {
      return left.isNew ? -1 : 1;
    }
    const leftTs = left.reasonTs ?? left.lastTs;
    const rightTs = right.reasonTs ?? right.lastTs;
    if (leftTs !== rightTs) {
      return leftTs > rightTs ? -1 : 1;
    }
    return left.channelId < right.channelId ? -1 : 1;
  });

export const teamRowsOf = ({
  workspaceId,
  snapshot: { userId, channels, myGroupIds },
  marks,
  channelReads,
  agentWrites,
  now,
}: Params): ReadonlyArray<TeamRow> => {
  const marksOf = teamMarksByThread({ marks });
  const startByChannel = new Map(channelReads.map((read) => [read.channelId, read.startTs]));
  const rows = channels.flatMap((channel) => {
    const { channelId } = channel;
    const agentReplies = teamAgentRepliesOf({ channel, userId, writes: agentWrites });
    const startTs = startByChannel.get(channelId) ?? teamStartTsOf({ channel, now });
    return teamThreadsOf({ channel, userId, writes: agentWrites, agentReplies }).flatMap((thread) =>
      teamRowOf({
        workspaceId,
        now,
        userId,
        myGroupIds,
        channel,
        thread,
        marks: marksOf({ channelId, threadTs: thread.threadTs }),
        startTs,
        agentReplies,
      }),
    );
  });
  return inOrder({ rows });
};
