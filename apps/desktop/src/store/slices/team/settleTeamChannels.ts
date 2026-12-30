import {
  endTeamLater,
  keepTeamThreadsWaiting,
  markTeamThreadsSeen,
  settleTeamChannelRead,
  startTeamChannel,
} from '@goodboy/db';
import type { WorkspaceId } from '@goodboy/types';
import { newestTsOf } from '../../../features/team/rows/newestTsOf';
import { teamAgeOf } from '../../../features/team/rows/teamAgeOf';
import { teamStartTsOf } from '../../../features/team/rows/teamStartTsOf';
import { TEAM_DAYS } from '../../../features/team/rows/TEAM_DAYS';
import type { TeamRow } from '../../../features/team/rows/teamRowTypes';
import type { TeamChannel } from '../../../features/team/rows/teamSnapshot';
import { tauriDatabase } from '../../../shared/lib/db';
import type { TeamFeed } from './state';
import { teamWrites } from './teamWrites';

type Params = {
  readonly workspaceId: WorkspaceId;
  readonly feed: TeamFeed;
  readonly channelIds: ReadonlyArray<string>;
  readonly now: number;
};

type ChannelParams = Pick<Params, 'workspaceId' | 'feed' | 'now'> & {
  readonly channel: TeamChannel;
  readonly rows: ReadonlyArray<TeamRow>;
};

type RowsParams = Omit<ChannelParams, 'workspaceId'>;

type Waiting = {
  readonly threadTs: string;
  readonly lastTs: string;
};

const db = tauriDatabase;

const seenThreadsOf = ({
  feed,
  channel,
  rows,
  now,
}: RowsParams): ReadonlyArray<{ channelId: string; threadTs: string; lastTs: string }> => {
  const { channelId } = channel;
  const startTs = feed.channelReads.find((read) => read.channelId === channelId)?.startTs ?? '';
  const seenByThread = new Map(
    feed.marks
      .filter((mark) => mark.kind === 'seen' && mark.channelId === channelId)
      .map((mark) => [mark.threadTs, mark.lastTs]),
  );
  return rows.flatMap(({ threadTs, ownTs, readInSlackTs }) => {
    const readTs = newestTsOf({ times: [ownTs, readInSlackTs] });
    const isKnown =
      readTs === null ||
      readTs <= startTs ||
      readTs <= (seenByThread.get(threadTs) ?? '') ||
      teamAgeOf({ ts: readTs, now }) >= TEAM_DAYS.forgottenAfterMs;
    return isKnown ? [] : [{ channelId, threadTs, lastTs: readTs }];
  });
};

const endLaters = async ({ feed, channel, rows }: Omit<RowsParams, 'now'>): Promise<boolean> => {
  const ended = feed.marks.filter((mark) => {
    if (mark.kind !== 'later' || mark.channelId !== channel.channelId) {
      return false;
    }
    const row = rows.find(({ threadTs }) => threadTs === mark.threadTs);
    return row !== undefined && row.place !== 'later' && row.why !== 'back';
  });
  for (const { channelId, threadTs, updatedAt } of ended) {
    await endTeamLater({ db, person: feed.person, channelId, threadTs, updatedAt });
  }
  return ended.length > 0;
};

const waitingOf = ({ rows }: Pick<ChannelParams, 'rows'>): ReadonlyArray<Waiting> =>
  rows.flatMap(({ place, why, reasonTs, threadTs }) =>
    place === 'forYou' && why !== 'back' && reasonTs !== null
      ? [{ threadTs, lastTs: reasonTs }]
      : [],
  );

const settleFound = async ({
  workspaceId,
  feed,
  channel: { channelId },
  rows,
  now,
}: ChannelParams): Promise<boolean> => {
  const waiting = waitingOf({ rows });
  const waitingThreads = new Set(waiting.map(({ threadTs }) => threadTs));
  const quietThreads = rows
    .map(({ threadTs }) => threadTs)
    .filter((threadTs) => !waitingThreads.has(threadTs));
  const key = `${workspaceId}:${channelId}`;
  const told = JSON.stringify([waiting, quietThreads]);
  if (teamWrites.settled.get(key) === told) {
    return false;
  }
  await keepTeamThreadsWaiting({
    db,
    person: feed.person,
    channelId,
    waiting,
    quietThreads,
    now,
  });
  teamWrites.settled.set(key, told);
  return waiting.length > 0;
};

const settleRead = async ({
  workspaceId,
  feed,
  channel,
  rows,
  now,
}: ChannelParams): Promise<void> => {
  const { channelId, repliesReadTo } = channel;
  if (repliesReadTo === null) {
    return;
  }
  const waiting = waitingOf({ rows });
  const waitingThreads = new Set(waiting.map(({ threadTs }) => threadTs));
  const readThreads = new Set(channel.threads.map(({ threadTs }) => threadTs));
  const quietThreads = rows
    .filter(({ threadTs, repliesCount }) => repliesCount === 0 || readThreads.has(threadTs))
    .map(({ threadTs }) => threadTs)
    .filter((threadTs) => !waitingThreads.has(threadTs));
  const key = `${workspaceId}:${channelId}`;
  const told = JSON.stringify([repliesReadTo, waiting, quietThreads]);
  if (teamWrites.settled.get(key) === told) {
    return;
  }
  const isSettled = await settleTeamChannelRead({
    db,
    person: feed.person,
    channelId,
    readTs: repliesReadTo,
    waiting,
    quietThreads,
    now,
  });
  if (isSettled) {
    teamWrites.settled.set(key, told);
  }
};

const settleChannel = async ({
  workspaceId,
  feed,
  channel,
  rows,
  now,
}: ChannelParams): Promise<boolean> => {
  const { person } = feed;
  const { channelId } = channel;
  const hasEndedLater = await endLaters({ feed, channel, rows });
  if (channel.isFound) {
    const threads = seenThreadsOf({ feed, channel, rows, now });
    await markTeamThreadsSeen({ db, person, threads, now });
    const hasKept = await settleFound({ workspaceId, feed, channel, rows, now });
    return hasKept || threads.length > 0 || hasEndedLater;
  }
  if (channel.readAt === null) {
    return hasEndedLater;
  }
  const isStarted = feed.channelReads.some((read) => read.channelId === channelId);
  if (!isStarted) {
    teamWrites.settled.delete(`${workspaceId}:${channelId}`);
    await startTeamChannel({
      db,
      person,
      channelId,
      startTs: teamStartTsOf({ channel, now }),
      now,
    });
  }
  const threads = isStarted ? seenThreadsOf({ feed, channel, rows, now }) : [];
  await markTeamThreadsSeen({ db, person, threads, now });
  await settleRead({ workspaceId, feed, channel, rows, now });
  return !isStarted || threads.length > 0 || hasEndedLater;
};

export const settleTeamChannels = async ({
  workspaceId,
  feed,
  channelIds,
  now,
}: Params): Promise<boolean> => {
  const wanted = new Set(channelIds);
  let hasMoved = false;
  for (const channel of feed.channels.filter(({ channelId }) => wanted.has(channelId))) {
    const rows = feed.rows.filter(({ channelId }) => channelId === channel.channelId);
    try {
      hasMoved = (await settleChannel({ workspaceId, feed, channel, rows, now })) || hasMoved;
    } catch (error: unknown) {
      console.warn('saving how far Slack was read failed', error);
    }
  }
  return hasMoved;
};
