import type { TeamAgentWrite } from '@goodboy/types';
import { isTeamTalk } from './isTeamTalk';
import { newestTsOf } from './newestTsOf';
import { teamOwnReactionsOf } from './teamOwnReactionsOf';
import type {
  TeamAgentReplies,
  TeamAuthor,
  TeamThreadMessage,
  TeamThreadView,
} from './teamRowTypes';
import type { TeamChannel, TeamMessage } from './teamSnapshot';
import { teamThreadTsOf } from './teamThreadTsOf';

type Params = {
  readonly channel: TeamChannel;
  readonly userId: string;
  readonly writes: ReadonlyArray<TeamAgentWrite>;
  readonly agentReplies: TeamAgentReplies;
};

type MessageParams = Omit<Params, 'channel'> & {
  readonly message: TeamMessage;
};

type AuthorParams = Pick<MessageParams, 'message' | 'userId' | 'agentReplies'>;

type UnreadParams = {
  readonly head: TeamMessage | null;
  readonly fetchedTs: string | null;
  readonly agentReplies: TeamAgentReplies;
};

type Draft = {
  readonly lastReadTs: string | null;
  readonly readToTs: string | null;
  readonly messages: Map<string, TeamMessage>;
};

const SEEING = 'eyes';
const SLACK_ITSELF = 'USLACKBOT';

const authorOf = ({ message, userId, agentReplies }: AuthorParams): TeamAuthor => {
  if (agentReplies.has(message.ts)) {
    return 'agent';
  }
  if (userId !== '' && message.userId === userId) {
    return 'me';
  }
  const isPerson =
    message.userId !== null &&
    message.userId !== SLACK_ITSELF &&
    message.subtype !== 'tombstone' &&
    !message.isRobot;
  return isPerson ? 'person' : 'robot';
};

const threadMessageOf = ({
  message,
  userId,
  writes,
  agentReplies,
}: MessageParams): TeamThreadMessage => {
  const reactions = teamOwnReactionsOf({ message, userId, writes });
  return {
    ...message,
    author: authorOf({ message, userId, agentReplies }),
    hasMyReaction: reactions.length > 0,
    hasMyAnswer: reactions.some((name) => name !== SEEING),
  };
};

const unreadReplyTsOf = ({ head, fetchedTs, agentReplies }: UnreadParams): string | null => {
  let ts = head?.latestReplyTs ?? null;
  while (ts !== null && ts > (fetchedTs ?? '')) {
    const write = agentReplies.get(ts);
    if (write === undefined || write.afterTs >= ts) {
      return ts;
    }
    ts = write.afterTs;
  }
  return null;
};

export const teamThreadsOf = ({
  channel,
  userId,
  writes,
  agentReplies,
}: Params): ReadonlyArray<TeamThreadView> => {
  const drafts = new Map<string, Draft>(
    channel.threads.map((thread) => [
      thread.threadTs,
      {
        lastReadTs: thread.lastReadTs,
        readToTs: thread.readToTs,
        messages: new Map(thread.messages.map((message) => [message.ts, message])),
      },
    ]),
  );
  channel.messages.forEach((message) => {
    const threadTs = teamThreadTsOf({ channel, message });
    const draft = drafts.get(threadTs);
    if (draft === undefined) {
      drafts.set(threadTs, {
        lastReadTs: null,
        readToTs: null,
        messages: new Map([[message.ts, message]]),
      });
      return;
    }
    draft.messages.set(message.ts, message);
  });
  const ownWrites = writes.filter((write) => write.channelId === channel.channelId);
  return [...drafts].flatMap(([threadTs, draft]): ReadonlyArray<TeamThreadView> => {
    const head = draft.messages.get(threadTs) ?? null;
    const messages = [...draft.messages.values()]
      .filter((message) => isTeamTalk({ message }))
      .sort((left, right) => (left.ts < right.ts ? -1 : 1))
      .map((message) => threadMessageOf({ message, userId, writes: ownWrites, agentReplies }));
    const { lastReadTs, readToTs } = draft;
    const fetchedTs = newestTsOf({ times: [threadTs, messages.at(-1)?.ts, readToTs] });
    const unreadReplyTs = unreadReplyTsOf({ head, fetchedTs, agentReplies });
    if (messages.length === 0) {
      return [];
    }
    return [{ threadTs, head, messages, lastReadTs, readToTs, unreadReplyTs }];
  });
};
