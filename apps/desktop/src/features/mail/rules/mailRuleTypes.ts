export type MailPerson = { readonly name: string; readonly address: string };

export type MailInvite = {
  readonly uid: string;
  readonly method: 'REQUEST' | 'REPLY' | 'CANCEL';
};

export type MailItem = {
  readonly id: string;
  readonly from: MailPerson;
  readonly to: ReadonlyArray<string>;
  readonly cc: ReadonlyArray<string>;
  readonly subject: string;
  readonly at: number;
  readonly text: string;
  readonly headers: Readonly<Record<string, string>>;
  readonly refs: ReadonlyArray<string>;
  readonly invite: MailInvite | null;
  readonly isVerified: boolean;
};

export type MailLock = 'certain' | 'possible';

export type MailWorkRef = {
  readonly sessionId: string;
  readonly items: ReadonlyArray<string>;
};

export type MailContext = {
  readonly myAddresses: ReadonlyArray<string>;
  readonly myNames: ReadonlyArray<string>;
  readonly knownPeople: ReadonlyArray<string>;
  readonly projects: ReadonlyArray<string>;
  readonly openWork: ReadonlyArray<MailWorkRef>;
};

export type MailKind = 'private' | 'code' | 'meeting' | 'money' | 'news' | 'notice' | 'person';

export type HostEventKind =
  'review' | 'mention' | 'failed' | 'passed' | 'closed' | 'security' | 'update';

export type HostEvent = {
  readonly item: string;
  readonly repo: string;
  readonly kind: HostEventKind;
};

export type MailGroupReason =
  'alone' | 'conversation' | 'item' | 'branch' | 'meeting' | 'invoice' | 'notice' | 'news';

export type MailTurn = 'yours' | 'theirs' | 'done';

export type MailWork =
  | 'reply'
  | 'check'
  | 'time'
  | 'review'
  | 'cause'
  | 'fix'
  | 'openItem'
  | 'list'
  | 'calendar'
  | 'openMail'
  | 'openSession'
  | 'none';

export type MailRow = {
  readonly key: string;
  readonly kind: MailKind;
  readonly mails: ReadonlyArray<MailItem>;
  readonly reason: MailGroupReason;
  readonly turn: MailTurn;
  readonly work: MailWork;
  readonly sessionId: string | null;
  readonly isFirstContact: boolean;
  readonly lockedIds: ReadonlyArray<string>;
};
