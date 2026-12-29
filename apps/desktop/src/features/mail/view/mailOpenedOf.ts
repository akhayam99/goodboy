import type { MailMessage } from '@goodboy/types';
import type { MailViewRow } from './mailViewTypes';

type Params = { readonly row: Pick<MailViewRow, 'mails'> };

export const mailOpenedOf = ({ row }: Params): MailMessage | null =>
  row.mails.filter((mail) => mail.box === 'inbox').at(-1) ?? row.mails.at(-1) ?? null;
