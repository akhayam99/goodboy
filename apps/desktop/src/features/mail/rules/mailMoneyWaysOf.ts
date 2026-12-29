import { isMoneyOpenLine } from './isMoneyOpenLine';
import { MAIL_MONEY_WORDS } from './MAIL_MONEY_WORDS';

export type MailMoneyWay = 'in' | 'out';

type Params = {
  readonly subject: string;
  readonly text: string;
};

type LineParams = { readonly line: string };

const MAX_LINE = 400;
const MAX_LINES = 80;

const waysOf = ({ line }: LineParams): ReadonlyArray<MailMoneyWay> => {
  const words = line.slice(0, MAX_LINE);
  const isIn = MAIL_MONEY_WORDS.incoming.test(words);
  const isOut = MAIL_MONEY_WORDS.outgoing.test(words) && !MAIL_MONEY_WORDS.toMe.test(words);
  if ((!isIn && !isOut) || isMoneyOpenLine({ line: words })) {
    return [];
  }
  return [...(isIn ? (['in'] as const) : []), ...(isOut ? (['out'] as const) : [])];
};

export const mailMoneyWaysOf = ({ subject, text }: Params): ReadonlySet<MailMoneyWay> => {
  const named = waysOf({ line: subject });
  if (named.length > 0) {
    return new Set(named);
  }
  const lines = text.split(/\n|(?<=\p{L}{3}[.!?])\s(?=\p{Lu})/u, MAX_LINES);
  return new Set(lines.flatMap((line) => waysOf({ line })));
};
