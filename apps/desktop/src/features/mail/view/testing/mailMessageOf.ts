import { brandId, type MailAccountId, type MailMessage } from '@goodboy/types';

type Params = Partial<Omit<MailMessage, 'from' | 'at' | 'uid'>> & {
  readonly uid?: number;
  readonly from?: string;
  readonly name?: string;
  readonly hoursAgo?: number;
};

export const MAIL_NOW = new Date(2026, 11, 25, 20).getTime();

export const mailMessageOf = ({
  uid = 1,
  from = 'nora@northwind.example',
  name = '',
  hoursAgo = 1,
  ...rest
}: Params = {}): MailMessage => ({
  id: `mail-${uid}`,
  accountId: brandId<MailAccountId>({ value: 'box-work' }),
  box: 'inbox',
  uid,
  from: { name, address: from },
  to: ['me@harborline.example'],
  cc: [],
  replyTo: null,
  subject: '',
  at: MAIL_NOW - hoursAgo * 3_600_000,
  text: '',
  spans: null,
  isTextCut: false,
  hasFormatted: false,
  headers: {},
  refs: [],
  invite: null,
  isReported: true,
  isVerified: true,
  signedBy: null,
  linkHosts: [],
  attachments: [],
  ...rest,
});
