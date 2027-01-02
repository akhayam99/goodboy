import { cutAtWord } from './cutAtWord';
import type { SaidQuote } from './saidPartsOf';
import { untrustedBlock } from './untrustedBlock';

type Params = {
  readonly quotes: ReadonlyArray<SaidQuote>;
  readonly max: number;
};

const MIN_QUOTE = 40;

export const quotesTextOf = ({ quotes, max }: Params): string => {
  const blocks: string[] = [];
  let room = max;
  for (const { source, text } of quotes) {
    if (room < MIN_QUOTE) {
      break;
    }
    const cut = cutAtWord({ text, max: room }).trimEnd();
    room -= cut.length;
    blocks.push(
      untrustedBlock({ source, text: cut.length < text.trimEnd().length ? `${cut}...` : cut }),
    );
  }
  const unshown = quotes.length - blocks.length;
  return [...blocks, ...(unshown === 0 ? [] : [`[${unshown} quoted texts left out]`])].join('\n');
};
