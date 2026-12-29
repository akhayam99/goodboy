import type { MailChatTurn } from '../../../../../../features/mail/work/mailChatTypes';
import type { MailSceneVariant } from './mailSceneSeed';

type TurnParams = Pick<MailChatTurn, 'id' | 'question'> & Partial<MailChatTurn>;

const turnOf = ({ id, question, ...rest }: TurnParams): MailChatTurn => ({
  id,
  accountIds: [],
  question,
  status: 'done',
  answer: null,
  readBy: { providerId: 'anthropic', label: 'Claude' },
  error: null,
  runId: null,
  isReplyAsked: false,
  check: null,
  ...rest,
});

const ASKED = turnOf({
  id: 'asked',
  question: 'What do they want from me?',
  answer:
    'Nora wants to know if the refund rounding fix lands by Friday, because their accountant closes the month then. If not, they will correct the two invoices by hand.',
});

const FOLLOWED = turnOf({
  id: 'followed',
  question: 'By when do I have to answer?',
  answer:
    'Before Friday. The mail gives no hour, so Thursday leaves them time to correct the invoices.',
});

const DOUBTED = turnOf({
  id: 'doubted',
  question: 'Is this bug real?',
  answer: 'They say two refunded invoices are off by one cent. The mail alone does not prove it.',
  check: {
    account:
      'They say an invoice is off by one cent after a refund. Look at how a refund rounds the total of an invoice.',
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
      'Yes. A refund rounds each line and then the total again, so an invoice with three lines can lose one cent. It happens in ledger-core/src/refund/roundRefund.ts:42.',
    readBy: { providerId: 'anthropic', label: 'Claude' },
    error: null,
  },
});

const LONG = ['one', 'two', 'three', 'four'].map((id) =>
  turnOf({
    id,
    question:
      'Can you go through every invoice in the attachment, tell me which ones are off, by how much, and if the same rounding also changed the totals of the refunds we sent in November to Cascadia Hosting Services International?',
    answer:
      'The mail names two invoices of last week, both off by one cent after a refund. It does not list the amounts.\n\nThe attachment is not read here, so the totals of November are unknown. Ask Nora for the two invoice numbers, or open the file yourself.',
  }),
);

export const MAIL_CHATS: Readonly<Partial<Record<MailSceneVariant, ReadonlyArray<MailChatTurn>>>> =
  {
    answer: [ASKED],
    questions: [ASKED, FOLLOWED],
    'chat-folded': [ASKED, FOLLOWED],
    'chat-draft': [ASKED, FOLLOWED],
    'chat-long': [ASKED, FOLLOWED, ...LONG],
    'code-offer': [DOUBTED],
    'code-found': [CHECKED],
    'chat-failed': [
      turnOf({
        id: 'failed',
        question: 'What do they want from me?',
        status: 'failed',
        readBy: null,
        error: 'No provider gave a usable answer. Try again.',
      }),
    ],
  };
