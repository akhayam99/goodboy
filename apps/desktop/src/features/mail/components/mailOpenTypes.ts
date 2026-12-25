import type { MailEntry } from '../view/mailEntryTypes';

export type MailOpenParams = {
  readonly entry: MailEntry;
  readonly isChecking?: boolean;
};

export type MailOpen = (params: MailOpenParams) => void;
