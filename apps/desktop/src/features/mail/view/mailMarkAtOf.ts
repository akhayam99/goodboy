import type { MailViewRow } from './mailViewTypes';

type Params = { readonly row: Pick<MailViewRow, 'mails' | 'lastMailAt'> };

export const mailMarkAtOf = ({ row }: Params): number => {
  const incoming = row.mails.filter((mail) => mail.box === 'inbox').map((mail) => mail.at);
  return incoming.length === 0 ? row.lastMailAt : Math.min(row.lastMailAt, Math.max(...incoming));
};
