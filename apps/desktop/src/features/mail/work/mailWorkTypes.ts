import type { ProviderId } from '@goodboy/types';

export type MailWorkResult<T> =
  ({ readonly isOk: true } & T) | { readonly isOk: false; readonly message: string };

export type MailReader = {
  readonly providerId: ProviderId;
  readonly label: string;
};

export type MailReaderListener = (reader: MailReader) => void;

export type MailFreeTime = {
  readonly label: string;
  readonly from: number;
  readonly to: number;
  readonly isFree: boolean;
};

export type MailRunParams = { readonly runId: string };

export type MailRunListener = (params: MailRunParams) => void;
