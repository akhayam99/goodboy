import { framedPartsOf } from './framedPartsOf';
import { UNTRUSTED_HEAD, UNTRUSTED_RULE } from './untrustedFrame';

type Params = {
  readonly text: string;
};

export type SaidQuote = {
  readonly source: string;
  readonly text: string;
};

export type SaidParts = {
  readonly own: string;
  readonly quotes: ReadonlyArray<SaidQuote>;
};

const QUOTED_SOURCE = 'a text the user quoted';
const QUOTE_MARK = /^\s*>\s?/;

type HeadParams = {
  readonly raw: string;
};

const quoteSourceOf = ({ raw }: HeadParams): string => {
  const [head = ''] = raw.split('\n');
  return head.slice(UNTRUSTED_HEAD.length, -UNTRUSTED_RULE.length);
};

export const saidPartsOf = ({ text }: Params): SaidParts => {
  const own: string[] = [];
  const quotes: SaidQuote[] = [];
  for (const part of framedPartsOf({ text })) {
    if (part.kind === 'framed') {
      quotes.push({ source: quoteSourceOf({ raw: part.raw }), text: part.text });
      continue;
    }
    const lines = part.text.split('\n');
    own.push(...lines.filter((line) => !QUOTE_MARK.test(line)));
    const quoted = lines.filter((line) => QUOTE_MARK.test(line));
    if (quoted.length > 0) {
      quotes.push({
        source: QUOTED_SOURCE,
        text: quoted.map((line) => line.replace(QUOTE_MARK, '')).join('\n'),
      });
    }
  }
  return {
    own: own.join('\n').trim(),
    quotes: quotes.filter((quote) => quote.text.trim() !== ''),
  };
};
