import { TEAM_TALK } from '../../../features/team/rows/TEAM_TALK';
import type {
  TeamChannel,
  TeamMessage,
  TeamThread,
} from '../../../features/team/rows/teamSnapshot';

type Params = {
  readonly channels: ReadonlyArray<TeamChannel>;
  readonly channelId: string;
  readonly threadTs: string;
  readonly message: TeamMessage;
};

type ThreadsParams = Omit<Params, 'channels' | 'channelId'> & {
  readonly channel: TeamChannel;
};

const threadsWithReply = ({
  channel,
  threadTs,
  message,
}: ThreadsParams): ReadonlyArray<TeamThread> => {
  const known = channel.threads.find((thread) => thread.threadTs === threadTs);
  if (known === undefined) {
    const head = channel.messages.filter(({ ts }) => ts === threadTs);
    return [
      ...channel.threads,
      { threadTs, lastReadTs: null, readToTs: null, messages: [...head, message] },
    ];
  }
  if (known.messages.some(({ ts }) => ts === message.ts)) {
    return channel.threads;
  }
  return channel.threads.map((thread) =>
    thread === known ? { ...thread, messages: [...thread.messages, message] } : thread,
  );
};

const channelWithReply = ({ channel, threadTs, message }: ThreadsParams): TeamChannel => {
  if (threadTs !== TEAM_TALK) {
    return { ...channel, threads: threadsWithReply({ channel, threadTs, message }) };
  }
  const isKnown = channel.messages.some(({ ts }) => ts === message.ts);
  return isKnown ? channel : { ...channel, messages: [...channel.messages, message] };
};

export const withTeamReply = ({
  channels,
  channelId,
  threadTs,
  message,
}: Params): ReadonlyArray<TeamChannel> =>
  channels.map((channel) =>
    channel.channelId === channelId ? channelWithReply({ channel, threadTs, message }) : channel,
  );
