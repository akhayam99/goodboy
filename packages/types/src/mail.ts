export type MailAccountId = string & { readonly __brand: 'MailAccountId' };

export const MAIL_ACCOUNT_SOURCES = ['imap', 'mac'] as const;
export type MailAccountSource = (typeof MAIL_ACCOUNT_SOURCES)[number];

export type MailAccount = Readonly<{
  id: MailAccountId;
  address: string;
  host: string;
  port: number;
  source: MailAccountSource;
  macId: string | null;
  createdAt: number;
}>;

export type MailMacAccount = Readonly<{
  macId: string;
  address: string;
  host: string;
}>;

export type MailMacState = 'ready' | 'closed' | 'unasked' | 'denied' | 'exposed' | 'unsupported';

export type MailMacPane = 'accounts' | 'automation';

export type MailConnectRequest = Readonly<{
  address: string;
  host: string;
  port: number;
  password: string;
}>;

export const MAIL_FAILURE_KINDS = [
  'sign_in_refused',
  'imap_off',
  'org_refused',
  'host_refused',
  'network',
  'timeout',
  'keychain',
  'refused',
  'mac_denied',
  'mac_exposed',
  'mac_unchecked',
  'mac_mail',
  'mac_closed',
  'mac_busy',
  'mac_gone',
  'mac_folder',
  'mac_loading',
  'failed',
] as const;
export type MailFailureKind = (typeof MAIL_FAILURE_KINDS)[number];

export type MailAccountFailure = Readonly<{
  accountId: MailAccountId;
  kind: MailFailureKind;
  message: string;
}>;

export type MailBoxName = 'inbox' | 'sent';

export type MailInvite = Readonly<{
  uid: string;
  method: 'REQUEST' | 'REPLY' | 'CANCEL';
}>;

export type MailAttachment = Readonly<{
  name: string;
  mimeType: string;
  size: number;
}>;

export type MailTextSpan = Readonly<{
  kind: 'link' | 'title';
  from: number;
  to: number;
  end: number;
}>;

export type MailText = Readonly<{
  text: string;
  spans: ReadonlyArray<MailTextSpan> | null;
  isTextCut: boolean;
}>;

export type MailWhole = Readonly<{
  text: MailText;
  formatted: MailText | null;
  undrawn: string | null;
  linkHosts: ReadonlyArray<string>;
}>;

export type MailMessage = Readonly<{
  id: string;
  accountId: MailAccountId;
  box: MailBoxName;
  uid: number;
  from: Readonly<{ name: string; address: string }>;
  to: ReadonlyArray<string>;
  cc: ReadonlyArray<string>;
  replyTo: string | null;
  subject: string;
  at: number;
  text: string;
  spans: ReadonlyArray<MailTextSpan> | null;
  isTextCut: boolean;
  hasFormatted: boolean;
  headers: Readonly<Record<string, string>>;
  refs: ReadonlyArray<string>;
  invite: MailInvite | null;
  isReported: boolean;
  isVerified: boolean;
  signedBy: string | null;
  linkHosts: ReadonlyArray<string>;
  attachments: ReadonlyArray<MailAttachment>;
}>;

export type MailListRequest = Readonly<{
  accounts: ReadonlyArray<MailAccount>;
  since: number;
  canOpenMail: boolean;
  isFresh: boolean;
  isPressed: boolean;
}>;

export type MailList = Readonly<{
  items: ReadonlyArray<MailMessage>;
  failedAccounts: ReadonlyArray<MailAccountFailure>;
  sentMissing: ReadonlyArray<MailAccountId>;
  isCut: boolean;
  isPartial: boolean;
  missed: number;
  isWaking: boolean;
  isBusy: boolean;
  waitMs: number;
  listedAt: number | null;
}>;

export type MailDraftRequest = Readonly<{
  account: MailAccount;
  to: string;
  subject: string;
  text: string;
  inReplyTo: string | null;
  inReplyToUid: number | null;
  refs: ReadonlyArray<string>;
}>;

export type MailSenderLogo = Readonly<{
  domain: string;
  logo: string | null;
}>;

export type MailDomainAge = Readonly<{
  domain: string;
  registeredAt: number | null;
}>;

export const MAIL_MARK_KINDS = ['done', 'later', 'seen'] as const;
export type MailMarkKind = (typeof MAIL_MARK_KINDS)[number];

export type MailMark = Readonly<{
  rowHash: string;
  kind: MailMarkKind;
  lastMailAt: number;
  until: number | null;
  createdAt: number;
}>;

export const MAIL_HIDE_KINDS = ['sender', 'pile', 'zone'] as const;
export type MailHideKind = (typeof MAIL_HIDE_KINDS)[number];

export type MailHide = Readonly<{
  kind: MailHideKind;
  value: string;
  createdAt: number;
}>;
