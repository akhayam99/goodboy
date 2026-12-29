import type { MailAccountId, ProviderRunId } from '@goodboy/types';
import type { MailReader } from './mailWorkTypes';

export type MailChatStatus = 'running' | 'done' | 'failed';

export type MailCodeCheck = {
  readonly account: string;
  readonly status: 'offered' | MailChatStatus;
  readonly runId: ProviderRunId | null;
  readonly found: string | null;
  readonly readBy: MailReader | null;
  readonly error: string | null;
};

export type MailChatTurn = {
  readonly id: string;
  readonly accountIds: ReadonlyArray<MailAccountId>;
  readonly question: string;
  readonly status: MailChatStatus;
  readonly runId: string | null;
  readonly answer: string | null;
  readonly readBy: MailReader | null;
  readonly error: string | null;
  readonly isReplyAsked: boolean;
  readonly check: MailCodeCheck | null;
};
