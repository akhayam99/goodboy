import { meetingTokensOf } from '@goodboy/db/meetings';
import { countNoun } from '../../../../../../shared/utils/countNoun';
import { useAppStore } from '../../../../../../store';
import { isChannelNamed } from '../../../../../team/look/isChannelNamed';
import { isSamePerson } from '../../../../../team/look/isSamePerson';
import { loadOpenWords } from '../../../../../team/look/loadOpenWords';
import { noThreadsReasonOf } from '../../../../../team/look/noThreadsReasonOf';
import { OPEN_THREAD_LINES } from '../../../../../team/look/OPEN_THREAD_LINES';
import { openChannelsOf } from '../../../../../team/look/openChannelsOf';
import { openThreadHitsOf, type OpenThreadHit } from '../../../../../team/look/openThreadHitsOf';
import { withPublicNames } from '../../../../../team/look/withPublicNames';
import { teamReadingOf } from '../../../../../team/rows/teamReadingOf';
import { teamReader } from '../../../../../team/teamReader';
import { notAvailableOf } from '../notAvailableOf';
import type { PrivateLookParams } from '../privateLookTypes';
import type { UntrustedRead } from '../untrustedRead';
import { threadLinesOf, type ThreadLine } from './threadLinesOf';

export type ThreadsRead = UntrustedRead & {
  readonly threads?: ReadonlyArray<ThreadLine>;
  readonly onScreen?: string;
  readonly notConfirmed?: string;
  readonly isStillReading?: boolean;
};

type HitParams = { readonly hit: OpenThreadHit };

const { source, noAnswer, changed, closed, noChannel, noWord, nothingWaits, notFound } =
  OPEN_THREAD_LINES;
const MOST_CHANNELS = 12;

export const lookThreads = async ({
  args,
  state,
  handles,
  workspaceId,
  now,
}: PrivateLookParams): Promise<ThreadsRead> => {
  const reason = noThreadsReasonOf({ state, workspaceId });
  if (reason !== null) {
    return notAvailableOf({ source, reason });
  }
  const query = typeof args.query === 'string' ? args.query.trim() : '';
  const channelName = typeof args.channel === 'string' ? args.channel.trim() : '';
  const isWaiting = args.show === 'waiting';
  if (query !== '' && meetingTokensOf({ text: query }).length === 0) {
    return notAvailableOf({ source, reason: noWord });
  }
  const words = await loadOpenWords({ workspaceId });
  const ask = { workspaceId, words, query, channelName, isWaiting };
  const before = useAppStore.getState();
  const onScreen = before.teamOnScreen[workspaceId] ?? null;
  const isScreenKnown = openChannelsOf({ state: before, workspaceId }).some(
    ({ channelId }) => channelId === onScreen?.channelId,
  );
  const wanted = new Set([
    ...(onScreen !== null && isScreenKnown ? [onScreen.channelId] : []),
    ...openThreadHitsOf({ ...ask, state: before }).map(({ channel }) => channel.channelId),
  ]);
  const channelIds = [...wanted].slice(0, MOST_CHANNELS);
  const answer = await teamReader
    .publicChannels({ workspaceId, channelIds })
    .catch(() => 'failed' as const);
  if (answer === 'failed') {
    return notAvailableOf({ source, reason: noAnswer });
  }
  const after = useAppStore.getState();
  const feed = after.teamFeeds[workspaceId];
  if (answer === null || feed === undefined || !isSamePerson({ one: feed.person, other: answer })) {
    return notAvailableOf({ source, reason: changed });
  }
  const { publicIds, unsureIds } = answer;
  if (channelIds.length > 0 && unsureIds.length === channelIds.length) {
    return notAvailableOf({ source, reason: noAnswer });
  }
  const isFront = ({ hit: { row } }: HitParams): boolean =>
    query === '' && onScreen?.channelId === row.channelId && onScreen.threadTs === row.threadTs;
  const hits = openThreadHitsOf({ ...ask, state: after }).filter(({ channel }) =>
    publicIds.includes(channel.channelId),
  );
  const threads = threadLinesOf({
    hits: [...hits.filter((hit) => isFront({ hit })), ...hits.filter((hit) => !isFront({ hit }))],
    workspaceId,
    handles,
    words: withPublicNames({ words, channels: feed.channels, publicIds }),
    query,
    userId: feed.person.userId,
    onScreen,
    now,
  });
  const isChannelOpen = openChannelsOf({ state: after, workspaceId }).some(
    (channel) =>
      isChannelNamed({ channel, channelName }) &&
      (!channelIds.includes(channel.channelId) ||
        [...publicIds, ...unsureIds].includes(channel.channelId)),
  );
  const emptyLine = (): string => {
    if (channelName !== '' && !isChannelOpen) {
      return noChannel;
    }
    return isWaiting && query === '' ? nothingWaits : notFound;
  };
  const isMore = hits.length > threads.length || wanted.size > channelIds.length;
  const count = countNoun({ count: threads.length, one: 'thread' });
  const isScreenClosed =
    onScreen !== null && ![...publicIds, ...unsureIds].includes(onScreen.channelId);
  return {
    text: threads.length === 0 ? emptyLine() : '',
    source,
    isTruncated: isMore,
    concluded: `Searched your Slack threads, ${isMore ? `${count} shown` : `${count} found`}`,
    threads,
    ...(isScreenClosed && { onScreen: closed }),
    ...(unsureIds.length > 0 && {
      notConfirmed: `Slack didn't confirm ${countNoun({ count: unsureIds.length, one: 'channel' })}, left out here.`,
    }),
    ...(!teamReadingOf({ channels: feed.channels }).isOver && { isStillReading: true }),
  };
};
