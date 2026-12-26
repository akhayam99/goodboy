import type { MailMessage } from '@goodboy/types';
import { lastHostEventOf } from './lastHostEventOf';
import { MAIL_FACT_WORDS } from './MAIL_FACT_WORDS';
import type { MailFact } from './mailViewTypes';
import { mailWordingOf } from './mailWordingOf';

type Params = { readonly mails: ReadonlyArray<MailMessage> };

export const codeFactOf = ({ mails }: Params): MailFact | null => {
  const event = lastHostEventOf({ mails });
  if (event === null || (event.kind !== 'closed' && event.kind !== 'passed')) {
    return null;
  }
  const name = event.item.slice(event.item.lastIndexOf('/') + 1);
  const small = name.replace('#', ' #').replace('!', ' !').replace('@', ' on ');
  if (event.kind === 'passed') {
    return { big: 'Checks pass', small, step: null };
  }
  const isMerged = mails.some((message) => MAIL_FACT_WORDS.merged.test(mailWordingOf({ message })));
  return { big: isMerged ? 'Merged' : 'Closed', small, step: null };
};
