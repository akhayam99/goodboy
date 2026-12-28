import { MAIL_LINK } from './MAIL_LINK';
import { MAIL_MONEY_WORDS } from './MAIL_MONEY_WORDS';

type Params = { readonly line: string };

const MAX_LINE = 400;
const BESIDE = new RegExp(MAIL_MONEY_WORDS.beside.source, 'giu');

export const isMoneyOpenLine = ({ line }: Params): boolean => {
  const words = line.slice(0, MAX_LINE).replace(MAIL_LINK, ' ').replace(BESIDE, ' ');
  return (
    words.includes('?') || MAIL_MONEY_WORDS.asks.test(words) || MAIL_MONEY_WORDS.later.test(words)
  );
};
