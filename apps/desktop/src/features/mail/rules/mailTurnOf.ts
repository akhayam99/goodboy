import { hostEventOf } from './hostEventOf';
import { isActionAsked } from './isActionAsked';
import { isAskingMe } from './isAskingMe';
import { MAIL_MONEY_WORDS } from './MAIL_MONEY_WORDS';
import { mailMoneyStateOf } from './mailMoneyStateOf';
import type { HostEventKind, MailContext, MailItem, MailKind, MailTurn } from './mailRuleTypes';
import { MAIL_WORDS } from './mailWords';
import { ownTextOf } from './ownTextOf';

type MailsParams = { readonly mails: ReadonlyArray<MailItem>; readonly context: MailContext };

type Params = MailsParams & { readonly kind: MailKind };

const HOST_ASKS: ReadonlySet<HostEventKind> = new Set(['review', 'mention', 'failed', 'security']);

const personTurnOf = ({ mails, context }: MailsParams): MailTurn => {
  const myLast = mails
    .map((mail) => context.myAddresses.includes(mail.from.address))
    .lastIndexOf(true);
  if (mails.slice(myLast + 1).some((mail) => isAskingMe({ mail, context }))) {
    return 'yours';
  }
  const mine = myLast === mails.length - 1 ? mails[myLast] : undefined;
  if (mine === undefined) {
    return 'done';
  }
  const text = ownTextOf({ text: mine.text });
  return text.includes('?') || MAIL_WORDS.ask.test(text) ? 'theirs' : 'done';
};

const codeTurnOf = ({ mails }: MailsParams): MailTurn => {
  const last = mails
    .map((mail) => hostEventOf({ mail })?.kind)
    .filter((kind) => kind !== undefined && kind !== 'update')
    .at(-1);
  return last !== undefined && HOST_ASKS.has(last) ? 'yours' : 'done';
};

const moneyTurnOf = ({ mails }: MailsParams): MailTurn => {
  const last = mails.at(-1);
  const words = `${last?.subject ?? ''}\n${ownTextOf({ text: last?.text ?? '' })}`;
  if (MAIL_WORDS.unpaid.test(words)) {
    return 'yours';
  }
  if (last !== undefined && mailMoneyStateOf({ mail: last }) === 'open') {
    const isAutomatic = MAIL_MONEY_WORDS.automatic.test(words) && !isActionAsked({ mail: last });
    return isAutomatic ? 'done' : 'yours';
  }
  const hasReceipt = mails.some(
    (mail) => MAIL_WORDS.receipt.test(mail.subject) || mailMoneyStateOf({ mail }) === 'moved',
  );
  return hasReceipt || MAIL_WORDS.settled.test(words) ? 'done' : 'yours';
};

const noticeTurnOf = ({ mails, context }: MailsParams): MailTurn => {
  const last = mails.at(-1);
  const words = `${last?.subject ?? ''}\n${ownTextOf({ text: last?.text ?? '' })}`;
  const isMine = context.projects.some((project) =>
    words.includes(project.split('/').at(-1) ?? project),
  );
  const isAlarm = MAIL_WORDS.alarm.test(words) && !MAIL_WORDS.calm.test(words);
  const isAsked = last !== undefined && isActionAsked({ mail: last });
  return (isMine && isAlarm) || isAsked ? 'yours' : 'done';
};

export const mailTurnOf = ({ mails, kind, context }: Params): MailTurn => {
  switch (kind) {
    case 'person':
      return personTurnOf({ mails, context });
    case 'code':
      return codeTurnOf({ mails, context });
    case 'money':
      return moneyTurnOf({ mails, context });
    case 'notice':
      return noticeTurnOf({ mails, context });
    case 'private':
    case 'meeting':
    case 'news':
      return 'done';
    default: {
      const unknownKind: never = kind;
      return unknownKind;
    }
  }
};
