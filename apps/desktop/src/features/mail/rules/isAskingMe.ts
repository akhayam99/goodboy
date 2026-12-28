import { isOutreachMail } from './isOutreachMail';
import type { MailContext, MailItem } from './mailRuleTypes';
import { MAIL_WORDS } from './mailWords';
import { ownTextOf } from './ownTextOf';

type Params = { readonly mail: MailItem; readonly context: MailContext };

const REGEX_SIGNS = /[.*+?^${}()|[\]\\]/g;
const MAX_DIRECT = 10;
const SHORT_THANKS = 160;

export const isAskingMe = ({ mail, context }: Params): boolean => {
  const { myAddresses, myNames, knownPeople } = context;
  const text = ownTextOf({ text: mail.text });
  const isInTo = mail.to.some((address) => myAddresses.includes(address));
  const isInCopy = mail.cc.some((address) => myAddresses.includes(address));
  const isDirect = isInTo && mail.to.length <= MAX_DIRECT;
  const isNamed = myNames.some((name) =>
    new RegExp(`\\b${name.replace(REGEX_SIGNS, '\\$&')}\\b`, 'i').test(text),
  );
  const isGroupAsk = !isInCopy && MAIL_WORDS.groupAsk.test(text);
  if (text === '' || (!isDirect && !isNamed && !isGroupAsk)) {
    return false;
  }
  const isKnown = knownPeople.includes(mail.from.address);
  if (!isKnown && isOutreachMail({ subject: mail.subject, text })) {
    return false;
  }
  if (MAIL_WORDS.ask.test(text)) {
    return true;
  }
  if (MAIL_WORDS.quiet.test(text) || MAIL_WORDS.quiet.test(mail.subject)) {
    return false;
  }
  const isThanks = MAIL_WORDS.thanks.test(text) && text.length <= SHORT_THANKS;
  return !isThanks || text.includes('?');
};
