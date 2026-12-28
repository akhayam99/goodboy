import { MAIL_ACCOUNT_CHECK } from './MAIL_ACCOUNT_CHECK';
import { MAIL_LINK } from './MAIL_LINK';
import { MAIL_SECRET_WORDS } from './MAIL_SECRET_WORDS';

type Params = { readonly text: string };

const ASKS = new RegExp(MAIL_ACCOUNT_CHECK.asks.source, 'giu');

export const isDatedAccountCheck = ({ text }: Params): boolean => {
  const words = text.replace(MAIL_LINK, ' ');
  return (
    MAIL_ACCOUNT_CHECK.account.test(words) &&
    MAIL_ACCOUNT_CHECK.deadline.test(words) &&
    !MAIL_ACCOUNT_CHECK.entry.test(words) &&
    !MAIL_SECRET_WORDS.action.test(words.replace(ASKS, ' '))
  );
};
