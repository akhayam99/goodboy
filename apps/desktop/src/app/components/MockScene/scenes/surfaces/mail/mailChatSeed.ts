import type { MailChatTurn } from '../../../../../../features/mail/work/mailChatTypes';
import type { MailSceneVariant } from './mailSceneSeed';

type TurnParams = Pick<MailChatTurn, 'id' | 'question'> & Partial<MailChatTurn>;

const turnOf = ({ id, question, ...rest }: TurnParams): MailChatTurn => ({
  id,
  question,
  status: 'done',
  answer: null,
  readBy: { providerId: 'anthropic', label: 'Claude' },
  error: null,
  isReplyAsked: false,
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
