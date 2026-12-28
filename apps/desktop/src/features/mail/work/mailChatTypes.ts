import type { MailReader } from './mailWorkTypes';

export type MailChatStatus = 'running' | 'done' | 'failed';

export type MailChatTurn = {
  readonly id: string;
  readonly question: string;
  readonly status: MailChatStatus;
  readonly answer: string | null;
  readonly readBy: MailReader | null;
  readonly error: string | null;
  readonly isReplyAsked: boolean;
};
