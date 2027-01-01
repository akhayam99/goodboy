import { oneLine } from './auto/oneLine';
import { quotesTextOf } from './quotesTextOf';
import { saidPartsOf } from './saidPartsOf';

type Params = {
  readonly text: string;
  readonly max: number;
  readonly quoteMax: number;
};

const NO_OWN_WORDS = '(no words of the user, only the text below)';

export const saidLineOf = ({ text, max, quoteMax }: Params): string => {
  const { own, quotes } = saidPartsOf({ text });
  const line = own === '' && quotes.length > 0 ? NO_OWN_WORDS : oneLine({ text: own, max });
  const quoted = quotesTextOf({ quotes, max: quoteMax });
  return quoted === '' ? line : `${line}\n${quoted}`;
};
