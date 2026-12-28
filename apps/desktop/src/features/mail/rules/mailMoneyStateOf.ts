import { isActionAsked } from './isActionAsked';
import { isBulkMail } from './isBulkMail';
import { isMoneyOpenLine } from './isMoneyOpenLine';
import { MAIL_LINK } from './MAIL_LINK';
import { MAIL_MONEY_WORDS } from './MAIL_MONEY_WORDS';
import { mailMoneyWaysOf } from './mailMoneyWaysOf';
import type { MailItem } from './mailRuleTypes';
import { MAIL_WORDS } from './mailWords';
import { ownTextOf } from './ownTextOf';

export type MailMoneyState = 'moved' | 'open';

type Params = { readonly mail: MailItem };

type TextParams = { readonly text: string };

const isAskedByHand = ({ text }: TextParams): boolean =>
  text.replace(MAIL_LINK, '') === text && MAIL_WORDS.ask.test(text);

export const mailMoneyStateOf = ({ mail }: Params): MailMoneyState | null => {
  const { subject } = mail;
  const isSettled = MAIL_MONEY_WORDS.settled.test(subject);
  const isMoved = isSettled || mailMoneyWaysOf({ subject, text: '' }).size > 0;
  const isMine = MAIL_MONEY_WORDS.mine.test(subject);
  const isAbout = isSettled || isMine || MAIL_MONEY_WORDS.first.test(subject);
  if (isMoneyOpenLine({ line: subject })) {
    const isNamed = isAbout || (MAIL_MONEY_WORDS.named.test(subject) && !isBulkMail({ mail }));
    return isNamed ? 'open' : null;
  }
  if (!isMoved && !isMine) {
    return null;
  }
  const text = ownTextOf({ text: mail.text });
  if (isActionAsked({ mail }) || isAskedByHand({ text })) {
    return 'open';
  }
  if (isMoved || mailMoneyWaysOf({ subject, text }).size > 0) {
    return 'moved';
  }
  return isBulkMail({ mail }) ? null : 'open';
};
