import type { MailChatTurn } from './mailChatTypes';

type Params = { readonly goal: string };

export const mailWishOf = ({ goal }: Params): MailChatTurn => ({
  id: 'wish',
  accountIds: [],
  question: goal,
  status: 'done',
  runId: null,
  answer: null,
  readBy: null,
  error: null,
  isReplyAsked: true,
  check: null,
});
