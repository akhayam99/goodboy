import { slackRefusalOf } from '../../../../../../features/integrations/slack/slackRefusalOf';
import type { SlackRefusal } from '../../../../../../features/integrations/slack/slackRefusalTypes';
import { slackUnsureOf } from '../../../../../../features/integrations/slack/slackUnsureOf';
import type { TeamChatTurn } from '../../../../../../features/team/work/teamChatTypes';
import type { TeamReply } from '../../../../../../store/slices/team/state';
import type { TeamSceneVariant } from './teamSceneTypes';

type TurnParams = Pick<TeamChatTurn, 'id' | 'question'> & Partial<TeamChatTurn>;

type VariantParams = {
  readonly variant: TeamSceneVariant;
};

type SaidParams = {
  readonly kind: string;
  readonly message: string;
};

type SceneOf<Value> = Readonly<Partial<Record<TeamSceneVariant, Value>>>;

const CLAUDE = { providerId: 'anthropic', label: 'Claude' } as const;

const turnOf = ({ id, question, ...rest }: TurnParams): TeamChatTurn => ({
  id,
  question,
  status: 'done',
  answer: null,
  readBy: CLAUDE,
  cover: null,
  error: null,
  runId: null,
  check: null,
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

const FAILED = turnOf({
  id: 'failed',
  question: 'What do they want from me?',
  status: 'failed',
  readBy: null,
  error: 'No provider gave a usable answer. Try again.',
});

const RUNNING = turnOf({
  id: 'running',
  question: 'What do they want from me?',
  status: 'running',
  readBy: null,
});

const MANY = ['one', 'two', 'three', 'four'].map((id) =>
  turnOf({
    id,
    question:
      'Can you go through every step of the export, tell me which ones are checked, who checked them, and if the same lock also held the settlement of Cascadia, Northwind and Acme during the whole run of last week?',
    answer:
      'The thread names sixty steps and says that each one is checked. It does not say who checked them.\n\nThe settlement of Cascadia is in the last message only, with no word about a lock. Ask Omar for the run of last week.',
    cover: 'the first and the last 48 messages',
  }),
);

export const TEAM_CHATS: SceneOf<ReadonlyArray<TeamChatTurn>> = {
  'ask-answer': [ASKED],
  'ask-many': MANY,
  'ask-failed': [FAILED],
  'ask-slow': [RUNNING],
  'ask-check': [DOUBTED],
  'ask-found': [CHECKED],
  'draft-choice': [ASKED],
};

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
  'Thanks for the nudge, Nora. The rounding in `splitRefund()` is what loses the cent. I will write here as soon as the fix is merged.';

export const TEAM_REPLIES: SceneOf<TeamReply> = {
  reply: REPLY,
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
    draft: { readBy: CLAUDE, sources: 'this thread', readToTs: '0', before: REPLY },
  },
};

const CHOICE =
  'Hi Nora, I saw it. The rounding in `splitRefund()` is what loses the cent. [The fix lands before Friday / It needs until next week.]';
const SLOW: ReadonlySet<TeamSceneVariant> = new Set(['draft-slow', 'ask-slow']);

export const teamSceneAnswerOf = async ({ variant }: VariantParams): Promise<unknown> => {
  if (SLOW.has(variant)) {
    return new Promise(() => undefined);
  }
  if (variant === 'draft-failed') {
    return { stdout: '', stderr: '', exitCode: 1 };
  }
  const reply = variant === 'draft-choice' ? CHOICE : DRAFTED;
  return {
    stdout: JSON.stringify({ type: 'result', result: JSON.stringify({ reply }) }),
    stderr: '',
    exitCode: 0,
  };
};
