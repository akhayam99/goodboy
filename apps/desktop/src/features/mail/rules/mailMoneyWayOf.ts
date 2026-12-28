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
  if (MAIL_MONEY_WORDS.stopped.test(words)) {
    return [];
  }
  return [
    ...(MAIL_MONEY_WORDS.incoming.test(words) ? (['in'] as const) : []),
    ...(MAIL_MONEY_WORDS.outgoing.test(words) ? (['out'] as const) : []),
  ];
};

export const mailMoneyWayOf = ({ subject, text }: Params): MailMoneyWay | null => {
  if (MAIL_MONEY_WORDS.stopped.test(subject)) {
    return null;
  }
  const named = waysOf({ line: subject });
  const lines = text.split(/\n|(?<=\p{L}{3}[.!?])\s(?=\p{Lu})/u, MAX_LINES);
  const found = new Set(named.length > 0 ? named : lines.flatMap((line) => waysOf({ line })));
  const [way] = found;
  return found.size === 1 && way !== undefined ? way : null;
};
