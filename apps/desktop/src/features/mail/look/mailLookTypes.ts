import type { MailMessage } from '@goodboy/types';
import type { MailImitation, MailViewRow } from '../view/mailViewTypes';

export type MailLookPlace = 'you' | 'know' | 'away' | 'warning' | 'done' | 'later';

export type MailLookRow = {
  readonly row: MailViewRow;
  readonly place: MailLookPlace;
  readonly imitation: MailImitation | null;
};

export type MailLookRead =
  | { readonly isOk: true; readonly mails: ReadonlyArray<MailMessage> }
  | { readonly isOk: false; readonly reason: string };

export type MailLook = {
  readonly rows: ReadonlyArray<MailLookRow>;
  readonly reads: Readonly<Partial<Record<string, MailLookRead>>>;
};

export type MailAsk = {
  readonly rowHash: string;
  readonly goal: string;
  readonly askedAt: number;
};
