import { writtenAddressesOf } from '../writtenAddressesOf';
import { isHeldBack } from './isHeldBack';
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

const SPACE = /\s/;

const namesSite = ({ site, sentence }: SentenceParams): boolean =>
  writtenAddressesOf({ text: sentence, protocol: new URL(site).protocol }).some(
    (url) => url.origin === site && url.username === '' && url.password === '',
  );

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
    .some(
      (sentence) =>
        namesSite({ site, sentence }) && !isHeldBack({ words: wordsAround({ site, sentence }) }),
    );
