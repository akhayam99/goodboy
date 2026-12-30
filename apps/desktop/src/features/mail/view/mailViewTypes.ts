import type { MailHide, MailMark, MailMessage } from '@goodboy/types';
import type { MailContext, MailKind, MailRow } from '../rules/mailRuleTypes';

export type MailZone = 'you' | 'know' | 'away';

export type MailPileName = 'news' | 'receipts' | 'waiting' | 'notices' | 'other';

export type MailSender = {
  readonly name: string;
  readonly address: string;
};

export type MailKnownSender = {
  readonly name: string;
  readonly isPerson: boolean;
};

export type MailFact = {
  readonly big: string;
  readonly small: string;
  readonly step: number | null;
};

export type MailCurrency = 'EUR' | 'USD' | 'GBP' | 'CHF';

export type MailAmount = {
  readonly cents: number;
  readonly currency: MailCurrency;
};

export type MailTotal = MailAmount & {
  readonly label: string;
};

export type MailImitationReason = 'letters' | 'domain' | 'name' | 'unsigned';

export type MailImitation = {
  readonly of: string;
  readonly reason: MailImitationReason;
};

export type MailBrand = {
  readonly label: string;
  readonly names: ReadonlyArray<string>;
  readonly domains: ReadonlyArray<string>;
};

export type MailViewRow = Pick<
  MailRow,
  'key' | 'turn' | 'work' | 'reason' | 'sessionId' | 'isFirstContact' | 'lockedIds'
> & {
  readonly kind: MailKind;
  readonly closedIds: ReadonlyArray<string>;
  readonly hash: string;
  readonly oldHashes: ReadonlyArray<string>;
  readonly mails: ReadonlyArray<MailMessage>;
  readonly sender: MailSender;
  readonly lastMailAt: number;
  readonly isUnread: boolean;
};

export type MailKnowRow = {
  readonly row: MailViewRow;
  readonly fact: MailFact | null;
};

export type MailWarning = {
  readonly row: MailViewRow;
  readonly imitation: MailImitation;
};

export type MailPile = {
  readonly name: MailPileName;
  readonly rows: ReadonlyArray<MailViewRow>;
  readonly senders: ReadonlyArray<MailSender>;
  readonly monthTotal: MailTotal | null;
};

export type MailView = {
  readonly you: ReadonlyArray<MailViewRow>;
  readonly know: ReadonlyArray<MailKnowRow>;
  readonly away: ReadonlyArray<MailPile>;
  readonly warnings: ReadonlyArray<MailWarning>;
  readonly done: ReadonlyArray<MailViewRow>;
  readonly later: ReadonlyArray<MailViewRow>;
  readonly senders: ReadonlyMap<string, MailKnownSender>;
  readonly hidden: {
    readonly mails: ReadonlyArray<MailMessage>;
    readonly piles: ReadonlyArray<MailPile>;
    readonly zones: ReadonlyArray<MailZone>;
  };
};

export type MailViewParams = {
  readonly messages: ReadonlyArray<MailMessage>;
  readonly context: MailContext;
  readonly marks: ReadonlyArray<MailMark>;
  readonly hides: ReadonlyArray<MailHide>;
  readonly now: number;
  readonly imitated: ReadonlyMap<MailMessage, MailImitation>;
};
