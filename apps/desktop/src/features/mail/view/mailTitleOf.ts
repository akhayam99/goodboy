import { lastHostEventOf } from './lastHostEventOf';
import { mailSubjectTextOf } from './mailSubjectTextOf';
import type { MailViewRow } from './mailViewTypes';

type Params = { readonly row: MailViewRow };

export const mailTitleOf = ({ row }: Params): string => {
  if (row.kind === 'meeting') {
    return mailSubjectTextOf({ row });
  }
  if (row.kind === 'code') {
    const item = lastHostEventOf({ mails: row.mails })?.item;
    if (item !== undefined) {
      const name = item.slice(item.lastIndexOf('/') + 1);
      return name.replace('#', ' #').replace('!', ' !').replace('@', ' on ');
    }
  }
  const { name, address } = row.sender;
  return name === '' ? address : name;
};
