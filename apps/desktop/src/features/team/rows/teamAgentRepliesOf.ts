import type { TeamAgentWrite } from '@goodboy/types';
import type { TeamAgentReplies } from './teamRowTypes';
import type { TeamChannel } from './teamSnapshot';

type Params = {
  readonly channel: TeamChannel;
  readonly userId: string;
  readonly writes: ReadonlyArray<TeamAgentWrite>;
};

type OwnParams = {
  readonly channel: TeamChannel;
  readonly userId: string;
  readonly threadTs: string;
};

const ownTimesOf = ({ channel, userId, threadTs }: OwnParams): ReadonlyArray<string> => {
  const thread = channel.threads.find((candidate) => candidate.threadTs === threadTs);
  const messages = [...channel.messages, ...(thread?.messages ?? [])];
  const times = messages
    .filter((message) => message.userId === userId && (message.threadTs ?? message.ts) === threadTs)
    .map((message) => message.ts);
  return [...new Set(times)].sort();
};

export const teamAgentRepliesOf = ({ channel, userId, writes }: Params): TeamAgentReplies => {
  const replies = writes.filter(
    (write) => write.kind === 'reply' && write.channelId === channel.channelId,
  );
  const known = new Map(
    replies.flatMap((write) => (write.messageTs === null ? [] : [[write.messageTs, write]])),
  );
  replies
    .filter((write) => write.messageTs === null)
    .sort((left, right) => Number(left.afterTs) - Number(right.afterTs))
    .forEach((write) => {
      const ts = ownTimesOf({ channel, userId, threadTs: write.threadTs }).find(
        (candidate) => candidate > write.afterTs && !known.has(candidate),
      );
      if (ts !== undefined) {
        known.set(ts, write);
      }
    });
  return known;
};
