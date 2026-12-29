import { stubStoryInvoke } from '../../../storyHarness';

const ME = 'U-ME';
const ROOT_TS = '1700000000.000100';

export const SLACK_ROOT_TS = ROOT_TS;
export const SLACK_CHANNEL = 'C-payments';

type FakeMessage = {
  readonly ts: string;
  readonly userId: string;
  readonly text: string;
};

type Answer = 'yes' | 'no' | 'lost' | 'lost-after-it-landed';

type Refusal = {
  readonly kind: string;
  readonly message: string;
};

const LOST: Refusal = {
  kind: 'unconfirmed',
  message: 'Slack did not answer. It may have been sent.',
};

const HTTP: Refusal = { kind: 'http', message: 'connection refused' };

type PostArgs = {
  readonly text: string;
};

type LookArgs = {
  readonly sinceTs: string;
  readonly texts: ReadonlyArray<string>;
};

type ReactionArgs = {
  readonly messageTs: string;
  readonly name: string;
};

const messageOf = ({ ts, userId, text }: FakeMessage) => ({
  ts,
  threadTs: ROOT_TS,
  userId,
  botId: null,
  text,
  subtype: null,
  replyCount: 0,
  replyUserCount: 0,
  postedAt: null,
  latestReplyAt: null,
  latestReplyTs: null,
  lastRead: null,
  reactions: [],
});

type FakeState = {
  answer: Answer;
  refusal: Refusal;
  readRefusal: Refusal;
  canRead: boolean;
  canLook: boolean;
  messages: Array<FakeMessage>;
  posts: Array<string>;
  reactions: Array<ReactionArgs>;
  looks: number;
};

export const createFakeSlack = () => {
  const slack: FakeState = {
    answer: 'yes',
    refusal: { kind: 'api', message: 'not_in_channel' },
    readRefusal: HTTP,
    canRead: true,
    canLook: true,
    messages: [{ ts: ROOT_TS, userId: 'U-Robin', text: 'Why did the refund job skip last night?' }],
    posts: [],
    reactions: [],
    looks: 0,
  };

  const write = <T>(land: () => T): T => {
    if (slack.answer === 'no') {
      throw slack.refusal;
    }
    if (slack.answer === 'lost') {
      throw LOST;
    }
    const landed = land();
    if (slack.answer === 'lost-after-it-landed') {
      throw LOST;
    }
    return landed;
  };

  const handlers = {
    slack_get_thread: () => {
      if (!slack.canRead) {
        throw slack.readRefusal;
      }
      return slack.messages.map(messageOf);
    },
    slack_has_reply: ({ sinceTs, texts }: LookArgs) => {
      slack.looks += 1;
      if (!slack.canLook) {
        throw HTTP;
      }
      return slack.messages.some(
        ({ ts, userId, text }) =>
          userId === ME && Number(ts) > Number(sinceTs) && texts.includes(text),
      );
    },
    slack_post_reply: ({ text }: PostArgs) => {
      slack.posts.push(text);
      return write(() => {
        const ts = `17000000${String(slack.messages.length).padStart(2, '0')}.000200`;
        const message = { ts, userId: ME, text };
        slack.messages.push(message);
        return messageOf(message);
      });
    },
    slack_add_reaction: ({ messageTs, name }: ReactionArgs) => {
      slack.reactions.push({ messageTs, name });
      return write(() => null);
    },
    slack_list_thread_heads: [],
    slack_list_users: [],
    slack_list_channels: [],
    slack_get_permalink: 'https://harborline.slack.com/archives/C-payments/p1700000000000100',
  };

  return { slack, plug: () => stubStoryInvoke(handlers), handlers };
};
