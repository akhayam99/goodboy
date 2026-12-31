import { writtenAddressesOf } from '../writtenAddressesOf';
import { isHeldBack } from './isHeldBack';
import { isOnlyAsking } from './isOnlyAsking';
import { sentencesOf } from './sentencesOf';
import { wordsOf } from './wordsOf';

type Params = {
  readonly site: string;
  readonly texts: ReadonlyArray<string>;
};

type SentenceParams = {
  readonly site: string;
  readonly sentence: string;
};

type PieceParams = {
  readonly piece: string;
};

const SPACE = /\s/;
const OPENERS = /^[(<[*_]+/;
const QUOTE_MARK = /["\u201c\u201d\u201e\u00ab\u00bb`]/u;
const WHOLE = /^(?:https?:\/\/|www\.)/i;
const OWN_COMPUTER = /^(?:localhost|127\.0\.0\.1):\d/i;

const protocolOf = ({ piece }: PieceParams): string | null => {
  if (WHOLE.test(piece)) {
    return 'https:';
  }
  return OWN_COMPUTER.test(piece) ? 'http:' : null;
};

const outsideQuotesOf = ({ sentence }: Pick<SentenceParams, 'sentence'>): string =>
  sentence
    .split(QUOTE_MARK)
    .filter((_part, at) => at % 2 === 0)
    .join(' ');

const namesSite = ({ site, sentence }: SentenceParams): boolean =>
  sentence.split(SPACE).some((raw) => {
    const piece = raw.replace(OPENERS, '');
    const protocol = protocolOf({ piece });
    return (
      protocol !== null &&
      writtenAddressesOf({ text: piece, protocol }).some(
        (url) => url.origin === site && url.username === '' && url.password === '',
      )
    );
  });

const wordsAround = ({ site, sentence }: SentenceParams): ReadonlyArray<string> =>
  wordsOf({
    text: sentence
      .split(SPACE)
      .filter((piece) => !namesSite({ site, sentence: piece }))
      .join(' '),
  });

export const isSiteNamedIn = ({ site, texts }: Params): boolean =>
  texts
    .flatMap((text) => sentencesOf({ text }))
    .filter((sentence) => !isOnlyAsking({ text: sentence }))
    .map((sentence) => outsideQuotesOf({ sentence }))
    .some(
      (sentence) =>
        namesSite({ site, sentence }) && !isHeldBack({ words: wordsAround({ site, sentence }) }),
    );
