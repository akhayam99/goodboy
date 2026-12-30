import { toCommandError } from '../../../shared/lib/invokeCommand';
import { computerWord } from '../../../shared/platform/computerWord';
import { slackNoRightOf } from './slackNoRightOf';
import type { SlackAct, SlackRefusal } from './slackRefusalTypes';

type Params = {
  readonly error: unknown;
  readonly act: SlackAct;
};

type MessageParams = {
  readonly message: string;
};

type RefusalOfAct = (params: Pick<Params, 'act'>) => SlackRefusal;

type Group = {
  readonly words: ReadonlyArray<string>;
  readonly refusal: RefusalOfAct;
};

type SaidParams = {
  readonly text: string;
  readonly react?: string;
  readonly fix?: SlackRefusal['fix'];
  readonly canSendAgain?: boolean;
};

const said =
  ({ text, react = text, fix = null, canSendAgain = false }: SaidParams): RefusalOfAct =>
  ({ act }) => ({ text: act === 'react' ? react : text, fix, canSendAgain });

const DEAD_KEY = said({
  text: "Slack doesn't accept this key anymore",
  fix: 'connect-again',
});

const CANT_READ = said({
  text: "This key can't read this conversation",
  fix: 'connect-again',
});

const NO_ANSWER = said({ text: "Slack doesn't answer.", canSendAgain: true });

const KEY_UNREAD: RefusalOfAct = () => ({
  text: `Your key couldn't be read on this ${computerWord()}.`,
  fix: null,
  canSendAgain: true,
});

const NOTHING_SENT = said({ text: 'Nothing was sent. Try again.', canSendAgain: true });

const GROUPS: ReadonlyArray<Group> = [
  { words: ['missing_scope'], refusal: slackNoRightOf },
  {
    words: ['no_permission'],
    refusal: said({
      text: "Slack doesn't let you write here.",
      react: "Slack doesn't let you react here.",
      fix: 'open-in-slack',
    }),
  },
  {
    words: ['invalid_auth'],
    refusal: said({
      text: "Slack doesn't accept this key or this network",
      fix: 'connect-again',
    }),
  },
  {
    words: [
      'not_authed',
      'token_revoked',
      'token_expired',
      'account_inactive',
      'not_allowed_token_type',
    ],
    refusal: DEAD_KEY,
  },
  {
    words: [
      'access_denied',
      'app_access_restricted',
      'ekm_access_denied',
      'enterprise_is_restricted',
      'team_access_not_granted',
    ],
    refusal: said({ text: 'Your Slack admin has to allow this.' }),
  },
  {
    words: ['org_login_required', 'team_added_to_org'],
    refusal: said({
      text: 'Slack is moving your workspace. Try again later.',
      canSendAgain: true,
    }),
  },
  {
    words: ['two_factor_setup_required'],
    refusal: said({
      text: 'Slack wants you to set up two factor sign in first.',
      fix: 'open-in-slack',
    }),
  },
  {
    words: ['accesslimited'],
    refusal: said({ text: "Slack doesn't take this from the network you are on." }),
  },
  {
    words: ['not_in_channel'],
    refusal: said({ text: 'Join this channel in Slack first.', fix: 'open-in-slack' }),
  },
  { words: ['channel_not_found'], refusal: said({ text: "Slack can't find this channel." }) },
  { words: ['thread_not_found'], refusal: said({ text: "Slack can't find this thread." }) },
  { words: ['message_not_found'], refusal: said({ text: "Slack can't find this message." }) },
  { words: ['user_not_found'], refusal: said({ text: "Slack can't find this person." }) },
  { words: ['team_not_found'], refusal: said({ text: "Slack can't find this workspace." }) },
  { words: ['is_archived'], refusal: said({ text: 'This channel is archived.' }) },
  {
    words: ['thread_locked', 'restricted_action_thread_locked'],
    refusal: said({ text: 'This thread is locked.' }),
  },
  {
    words: ['restricted_action_read_only_channel'],
    refusal: said({ text: 'Only some people can write in this channel.' }),
  },
  {
    words: ['restricted_action_thread_only_channel'],
    refusal: said({
      text: 'This channel takes replies in a thread only.',
      fix: 'open-in-slack',
    }),
  },
  {
    words: ['restricted_action_non_threadable_channel', 'cannot_reply_to_message'],
    refusal: said({ text: 'Slack takes no replies here.', fix: 'open-in-slack' }),
  },
  {
    words: ['restricted_action'],
    refusal: said({
      text: "Your workspace doesn't let you write here.",
      react: "Your workspace doesn't let you react here.",
    }),
  },
  {
    words: ['external_channel_migrating'],
    refusal: said({ text: 'Slack is moving this channel. Try again later.', canSendAgain: true }),
  },
  { words: ['messages_tab_disabled'], refusal: said({ text: 'This app takes no messages.' }) },
  {
    words: ['posting_to_channel_denied'],
    refusal: said({ text: "Files and images can't be sent to this channel." }),
  },
  {
    words: ['slack_connect_file_link_sharing_blocked'],
    refusal: said({ text: "Your workspace doesn't let you share this file link here." }),
  },
  {
    words: ['msg_too_long', 'msg_blocks_too_long'],
    refusal: said({ text: 'This reply is too long for Slack.' }),
  },
  { words: ['no_text'], refusal: said({ text: 'Slack asks for some words in the reply.' }) },
  {
    words: ['message_limit_exceeded'],
    refusal: said({
      text: 'Your workspace sent too many messages. Wait a moment.',
      canSendAgain: true,
    }),
  },
  {
    words: ['ratelimited', 'rate_limited'],
    refusal: said({ text: 'Slack asks to wait a moment.', canSendAgain: true }),
  },
  {
    words: ['invalid_name'],
    refusal: said({ text: "This Slack doesn't have that emoji." }),
  },
  {
    words: ['not_reactable', 'no_access'],
    refusal: said({ text: 'Slack takes no reactions here.' }),
  },
  {
    words: ['too_many_emoji'],
    refusal: said({ text: 'This message already has as many emoji as Slack takes.' }),
  },
  {
    words: ['too_many_reactions'],
    refusal: said({ text: 'You left as many reactions here as Slack takes.' }),
  },
  { words: ['already_reacted'], refusal: said({ text: 'You already left this reaction.' }) },
  { words: ['no_reaction'], refusal: said({ text: 'This reaction is already gone.' }) },
];

const BY_WORD: ReadonlyMap<string, RefusalOfAct> = new Map(
  GROUPS.flatMap(({ words, refusal }) => words.map((word) => [word, refusal] as const)),
);

const BY_OWN_KIND: ReadonlyMap<string, RefusalOfAct> = new Map([
  ['no_token', DEAD_KEY],
  ['credential', KEY_UNREAD],
  ['secret', KEY_UNREAD],
  ['blocked', said({ text: "Slack didn't answer this itself.", canSendAgain: true })],
  ['rate_limited', said({ text: 'Slack asks to wait a moment.', canSendAgain: true })],
  [
    'unconfirmed',
    said({
      text: "Slack didn't answer. It may have been sent.",
      react: "Slack didn't answer. It may have gone through.",
      fix: 'open-in-slack',
      canSendAgain: true,
    }),
  ],
  ['http', NO_ANSWER],
  ['timeout', NO_ANSWER],
  ['shape', NO_ANSWER],
  ['not_noted', NOTHING_SENT],
  ['unneeded', NOTHING_SENT],
]);

const BY_KIND: ReadonlyMap<string, RefusalOfAct> = new Map([
  ['scope', slackNoRightOf],
  ['auth', DEAD_KEY],
  ['not_found', said({ text: "Slack can't find this." })],
]);

const WORDS = /[a-z]+(?:_[a-z]+)*/g;
const NEEDED = /missing_scope: ([\w:.,-]+)/;
const SAID_BY_SLACK = /^(?:slack refused the call: )?([a-z][a-z0-9_]{0,80})(?=:|$)/;

const isAskedToWrite = ({ message }: MessageParams): boolean => {
  const needed = NEEDED.exec(message)?.[1];
  return needed === undefined || /(?:chat|reactions):write/.test(needed);
};

const unknownWordOf = ({ message }: MessageParams): SlackRefusal => {
  const word = SAID_BY_SLACK.exec(message)?.[1];
  return {
    text: word === undefined ? 'Slack refused this.' : `Slack refused this: ${word}`,
    fix: null,
    canSendAgain: false,
  };
};

export const slackRefusalOf = ({ error, act }: Params): SlackRefusal => {
  const { kind, message } = toCommandError(error);
  const own = BY_OWN_KIND.get(kind);
  if (own !== undefined) {
    return own({ act });
  }
  const word = message.match(WORDS)?.find((candidate) => BY_WORD.has(candidate));
  if (word === 'missing_scope' && !isAskedToWrite({ message })) {
    return CANT_READ({ act });
  }
  const known = BY_WORD.get(word ?? '') ?? BY_KIND.get(kind);
  if (known !== undefined) {
    return known({ act });
  }
  return kind === 'api' ? unknownWordOf({ message }) : NOTHING_SENT({ act });
};
