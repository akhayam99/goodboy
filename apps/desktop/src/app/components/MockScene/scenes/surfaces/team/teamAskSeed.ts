import { slackRefusalOf } from '../../../../../../features/integrations/slack/slackRefusalOf';
import type { SlackRefusal } from '../../../../../../features/integrations/slack/slackRefusalTypes';
import { slackUnsureOf } from '../../../../../../features/integrations/slack/slackUnsureOf';
import { HERE_KEY } from '../../../../../../features/team/work/HERE_KEY';
import { newThreadTurn } from '../../../../../../features/team/work/newThreadTurn';
import type { TeamChatTurn } from '../../../../../../features/team/work/teamChatTypes';
import type { LookSource } from '../../../../../../features/team/work/threadLookTypes';
import type { TeamReply } from '../../../../../../store/slices/team/state';
import type { TeamSceneVariant } from './teamSceneTypes';

type TurnParams = Pick<TeamChatTurn, 'id' | 'question'> & Partial<TeamChatTurn>;

type SourceParams = Pick<LookSource, 'label'> & Partial<LookSource>;

type VariantParams = {
  readonly variant: TeamSceneVariant;
};

type SaidParams = {
  readonly kind: string;
  readonly message: string;
};

type SceneOf<Value> = Readonly<Partial<Record<TeamSceneVariant, Value>>>;

const CLAUDE = { providerId: 'anthropic', label: 'Claude' } as const;

const sourceOf = ({ label, ...rest }: SourceParams): LookSource => ({
  key: label,
  label,
  read: 'whole',
  place: null,
  replaces: [],
  ...rest,
});

const HERE = sourceOf({ key: HERE_KEY, label: 'This thread' });

const turnOf = ({ id, question, ...rest }: TurnParams): TeamChatTurn => ({
  ...newThreadTurn({ id, question }),
  status: 'done',
  sources: [HERE],
  readers: [CLAUDE],
  spend: { usd: 0.012, tokens: 5200 },
  ...rest,
});

const ASKED = turnOf({
  id: 'asked',
  question: 'What do they want from me?',
  answer:
    'Nora wants to know if the fix for the refund lands before Friday, because Northwind asked again. Omar already found where the cent goes missing.',
});

const DOUBTED = turnOf({
  id: 'doubted',
  question: 'Is this bug real?',
  answer:
    'Omar can repeat it with two partial refunds on one invoice. The thread shows no fix yet.',
  check: {
    account:
      'They say an invoice comes back one cent short after two partial refunds. Look at how a refund rounds each part before the sum.',
    status: 'offered',
    runId: null,
    found: null,
    readBy: null,
    error: null,
  },
});

const CHECKED = turnOf({
  ...DOUBTED,
  id: 'checked',
  check: {
    account: '',
    status: 'done',
    runId: null,
    found:
      'Yes. Each part is rounded on its own and then added, so two parts of an odd total lose one cent. It happens in payments-api/src/refund/splitRefund.ts:18.',
    readBy: CLAUDE,
    error: null,
  },
});

const RUNNING = turnOf({
  id: 'running',
  question: 'What do they want from me?',
  status: 'running',
});

const BUGS = sourceOf({
  label: '#bugs',
  place: { kind: 'thread', channelId: 'C2', threadTs: '1' },
});
const TASK = sourceOf({
  label: 'LED-12',
  place: {
    kind: 'task',
    recordKey: 'linear:LED-12',
    url: 'https://linear.app/harborline/issue/LED-12',
  },
});
const ERROR = sourceOf({
  label: 'PAYMENTS-API-3F',
  place: { kind: 'task', recordKey: 'sentry:3F', url: 'https://sentry.io/issues/3' },
});
const CODE = sourceOf({ label: 'payments-api' });

const WIDE = turnOf({
  id: 'wide',
  question: 'Is this bug real, and is someone on it?',
  answer:
    'Yes. Two partial refunds on one invoice each round down, so one cent goes missing: payments-api/src/refund/splitRefund.ts:18. Omar has it as LED-12, in review since this morning. The same error came back 41 times this week, and #bugs asks for a fix before Friday.',
  sources: [HERE, BUGS, TASK, ERROR, CODE],
  spend: { usd: 0.031, tokens: 14_200 },
});

const LIMITED = turnOf({
  id: 'limited',
  question: 'Which of our clients did this hit, and since when?',
  answer:
    'Northwind and Acme for sure, both since the release of last Tuesday. I did not get to the threads about Cascadia, so it can be more than these two.',
  sources: [
    HERE,
    BUGS,
    sourceOf({ ...BUGS, key: 'bugs-2', label: '#bugs (2)' }),
    sourceOf({
      label: '#northwind-settlement-and-reconciliation',
      place: { kind: 'thread', channelId: 'C3', threadTs: '1' },
    }),
    TASK,
    sourceOf({ label: 'Linear', read: 'part' }),
  ],
  isAtLimit: true,
  spend: { usd: 0.058, tokens: 31_000 },
});

const MISSED = turnOf({
  id: 'missed',
  question: 'Is it still happening?',
  answer:
    'The last report here is from 09:41. Sentry gave no answer, so I cannot tell if the error came back after that. LED-12 is still in review, so the fix is not out.',
  sources: [HERE, TASK, sourceOf({ label: 'Sentry', read: 'none' })],
  spend: { usd: null, tokens: 9400 },
});

const FAILED = turnOf({
  id: 'failed',
  question: 'What do they want from me?',
  status: 'failed',
  sources: [HERE, BUGS],
  spend: { usd: 0.009, tokens: 4100 },
  error: 'No provider gave a usable answer. Try again.',
});

const LOOKING = turnOf({
  id: 'looking',
  question: 'Is this bug real, and is someone on it?',
  status: 'running',
  reading: 'Reading payments-api',
});

const LONG_ANSWER = `The thread names sixty steps and says that each one is checked.\n\n${'The settlement of Cascadia is in the last message only, with no word about a lock. Ask Omar for the run of last week. '.repeat(12)}`;

const MANY = ['one', 'two', 'three', 'four', 'five'].map((id) =>
  turnOf({
    id,
    question:
      'Can you go through every step of the export, tell me which ones are checked, who checked them, and if the same lock also held the settlement of Cascadia, Northwind and Acme during the whole run of last week?',
    answer:
      id === 'five'
        ? LONG_ANSWER
        : 'The thread names sixty steps and says that each one is checked. It does not say who checked them.\n\nThe settlement of Cascadia is in the last message only, with no word about a lock. Ask Omar for the run of last week.',
    sources: [sourceOf({ key: HERE_KEY, label: 'The first and the last 48 messages' })],
  }),
);

export const TEAM_CHATS: SceneOf<ReadonlyArray<TeamChatTurn>> = {
  'ask-answer': [ASKED],
  'ask-many': MANY,
  'ask-failed': [FAILED],
  'ask-slow': [RUNNING],
  'ask-check': [DOUBTED],
  'ask-found': [CHECKED],
  'ask-wide': [WIDE],
  'ask-limit': [LIMITED],
  'ask-missed': [MISSED],
  'ask-looking': [LOOKING],
  'draft-choice': [ASKED],
  'ask-linked': [ASKED],
  'ask-task': [CHECKED],
  'ask-session': [CHECKED],
  'ask-link': [ASKED],
  'ask-draft': [WIDE],
  'ask-reply': [ASKED, DOUBTED],
  'ask-fido': [ASKED],
  'ask-marks': [ASKED],
  'ask-marks-home': [ASKED],
};

export const TEAM_MARKED_CHATS: ReadonlyArray<ReadonlyArray<TeamChatTurn>> = [[RUNNING], [FAILED]];

const refusedWith = ({ kind, message }: SaidParams): SlackRefusal =>
  slackRefusalOf({ error: { kind, message }, act: 'reply' });

const REPLY: TeamReply = {
  text: 'Yes. The fix is in review, it goes out on Thursday.',
  step: 'writing',
  refusal: null,
  sinceTs: null,
  draft: null,
};

const DRAFTED =
  'Thanks for the nudge, Nora. The rounding in `splitRefund()` is what loses the cent. It happens when one invoice has two partial refunds.';

const WAY_OFFERED: TeamReply = {
  ...REPLY,
  text: DRAFTED,
  draft: {
    readBy: CLAUDE,
    sources: 'this thread',
    readToTs: null,
    before: null,
    wayOffer: { turnId: null, count: 43 },
  },
};

export const TEAM_REPLIES: SceneOf<TeamReply> = {
  reply: REPLY,
  'ask-task': REPLY,
  'ask-reply': REPLY,
  'read-only-words': REPLY,
  refused: {
    ...REPLY,
    step: 'refused',
    refusal: refusedWith({ kind: 'api', message: 'not_in_channel' }),
  },
  'refused-right': {
    ...REPLY,
    step: 'refused',
    refusal: refusedWith({ kind: 'scope', message: 'missing_scope: chat:write' }),
  },
  'refused-key': {
    ...REPLY,
    step: 'refused',
    refusal: refusedWith({ kind: 'auth', message: 'token_revoked' }),
  },
  'refused-place': {
    ...REPLY,
    step: 'refused',
    refusal: refusedWith({ kind: 'api', message: 'no_permission' }),
  },
  unsure: { ...REPLY, step: 'unsure', refusal: slackUnsureOf({ error: null }) },
  'unsure-network': {
    ...REPLY,
    step: 'unsure',
    refusal: slackUnsureOf({ error: { kind: 'blocked', message: '' } }),
  },
  'draft-over': REPLY,
  'draft-newer': {
    ...REPLY,
    text: DRAFTED,
    draft: { readBy: CLAUDE, sources: 'this thread', readToTs: '0', before: REPLY, wayOffer: null },
  },
  'way-offer': WAY_OFFERED,
  'way-learning': WAY_OFFERED,
  'way-failed': WAY_OFFERED,
  'way-used': {
    ...REPLY,
    text: 'saw it, the rounding in `splitRefund()` eats the cent, only with two partial refunds on one invoice :eyes:',
    draft: {
      readBy: CLAUDE,
      sources: 'this thread and how you write',
      readToTs: null,
      before: WAY_OFFERED,
      wayOffer: null,
    },
  },
};

const CHOICE =
  'Hi Nora, I saw it. The rounding in `splitRefund()` is what loses the cent. [The fix lands before Friday / It needs until next week.]';
const SLOW: ReadonlySet<TeamSceneVariant> = new Set(['draft-slow', 'ask-slow', 'way-learning']);

export const teamSceneAnswerOf = async ({ variant }: VariantParams): Promise<unknown> => {
  if (SLOW.has(variant)) {
    return new Promise(() => undefined);
  }
  if (variant === 'draft-failed' || variant === 'way-failed') {
    return { stdout: '', stderr: '', exitCode: 1 };
  }
  const reply = variant === 'draft-choice' ? CHOICE : DRAFTED;
  return {
    stdout: JSON.stringify({ type: 'result', result: JSON.stringify({ reply }) }),
    stderr: '',
    exitCode: 0,
  };
};
