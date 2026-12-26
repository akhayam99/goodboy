import type { MailItem } from '../mailRuleTypes';

type Params = Partial<Omit<MailItem, 'from' | 'at'>> & {
  readonly id?: string;
  readonly from?: string;
  readonly hoursAgo?: number;
};

const NOW = new Date(2026, 11, 25, 20).getTime();
const HOUR = 3_600_000;

export const mailOf = ({
  from = 'nora@northwind.example',
  hoursAgo = 1,
  ...rest
}: Params): MailItem => ({
  id: 'a',
  from: { name: '', address: from },
  to: ['me@harborline.example'],
  cc: [],
  subject: '',
  text: '',
  headers: {},
  refs: [],
  invite: null,
  isVerified: true,
  at: NOW - hoursAgo * HOUR,
  ...rest,
});
