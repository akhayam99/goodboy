import type { AgentId, ProviderId, SessionId } from '@goodboy/types';

export type MailWorkResult<T> =
  ({ readonly isOk: true } & T) | { readonly isOk: false; readonly message: string };

export type MailReader = {
  readonly providerId: ProviderId;
  readonly label: string;
};

export type MailReaderListener = (reader: MailReader) => void;

export type MailCheckStatus = 'running' | 'done' | 'failed';

export type MailCheck = {
  readonly status: MailCheckStatus;
  readonly finding: string | null;
  readonly sessionId: SessionId;
  readonly agentId: AgentId;
};

export type MailFreeTime = {
  readonly label: string;
  readonly from: number;
  readonly to: number;
  readonly isFree: boolean;
};
