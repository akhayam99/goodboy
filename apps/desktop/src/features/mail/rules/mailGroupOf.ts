import { hostEventOf } from './hostEventOf';
import type { MailGroupReason, MailItem, MailKind } from './mailRuleTypes';
import { mailSubjectOf } from './mailSubjectOf';

type Params = { readonly mail: MailItem; readonly kind: MailKind };

type MailGroup = { readonly key: string; readonly reason: MailGroupReason };

const INVOICE_NUMBER =
  /\b(?:invoice|fattura|bolletta|ricevuta|receipt|n\.|no\.)\s{0,2}(?:n\.\s?|no\.\s?|#)?([a-z]{0,6}[-/]?\d[\w/-]{1,30})/i;
const NUMBERS = /\d{1,20}/g;

export const mailGroupOf = ({ mail, kind }: Params): MailGroup => {
  const alone: MailGroup = { key: `mail:${mail.id}`, reason: 'alone' };
  switch (kind) {
    case 'private':
      return alone;
    case 'code': {
      const event = hostEventOf({ mail });
      if (event === null) {
        return alone;
      }
      const isBranch = event.item.startsWith(`${event.repo}@`);
      return { key: `code:${event.item}`, reason: isBranch ? 'branch' : 'item' };
    }
    case 'meeting':
      return mail.invite === null
        ? alone
        : { key: `meeting:${mail.invite.uid}`, reason: 'meeting' };
    case 'money': {
      const number = INVOICE_NUMBER.exec(mail.subject)?.[1];
      const domain = mail.from.address.split('@')[1] ?? '';
      return number === undefined
        ? alone
        : { key: `money:${domain}:${number.toLowerCase()}`, reason: 'invoice' };
    }
    case 'news':
      return { key: 'news', reason: 'news' };
    case 'notice': {
      const day = new Date(mail.at).toDateString();
      const shape = mailSubjectOf({ subject: mail.subject }).base.replace(NUMBERS, '#');
      return { key: `notice:${mail.from.address}:${day}:${shape}`, reason: 'notice' };
    }
    case 'person':
      return { key: `talk:${mail.refs[0] ?? mail.id}`, reason: 'conversation' };
    default: {
      const unknownKind: never = kind;
      return unknownKind;
    }
  }
};
