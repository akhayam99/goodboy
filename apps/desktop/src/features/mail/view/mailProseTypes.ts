export type MailLinkRef = {
  readonly address: string;
  readonly words: string | null;
};

export type MailFlatLink = MailLinkRef & {
  readonly isEnd: boolean;
  readonly from: number;
  readonly to: number;
};

export type MailFlatTitle = {
  readonly from: number;
  readonly to: number;
};

export type MailFlat = {
  readonly text: string;
  readonly links: ReadonlyArray<MailFlatLink>;
  readonly titles: ReadonlyArray<MailFlatTitle>;
};

export type MailRun = {
  readonly text: string;
  readonly link: MailLinkRef | null;
  readonly isLinkEnd: boolean;
};

export type MailBlockKind = 'title' | 'paragraph' | 'item';

export type MailBlock = {
  readonly kind: MailBlockKind;
  readonly mark: string;
  readonly runs: ReadonlyArray<MailRun>;
};

export type MailLinkSender = {
  readonly domain: string;
  readonly isTrusted: boolean;
};

export type MailLinkTone = 'same' | 'other' | 'through' | 'warning';

export type MailLinkSight = {
  readonly tone: MailLinkTone;
  readonly host: string;
  readonly note: string | null;
  readonly reason: string;
};
