import { COURTESY_WORDS } from './COURTESY_WORDS';
import { hasPointer } from './hasPointer';
import { NEGATION } from './NEGATION';
import { OPEN_ENDS } from './OPEN_ENDS';
import { STATE_VERBS } from './STATE_VERBS';
import { stopOf } from './stopOf';
import { wordSpansOf, type WordSpan } from './wordSpansOf';

type Params = {
  readonly before: string;
  readonly message: string;
  readonly isSaidAgain?: boolean;
};

type CoverParams = {
  readonly words: ReadonlyArray<WordSpan>;
  readonly message: string;
};

const SENTENCE_END = /[!?]|(?<!\.)\.(?!\.)/u;
const MOST_LOST = 5;
const STEM = 4;
const LINKS: ReadonlySet<string> = new Set(
  'and e ed then poi or o but ma if se when quando because perche mentre while so quindi'.split(
    ' ',
  ),
);
const LIGHT: ReadonlySet<string> = new Set(
  'i io we want need like vorrei voglio let me mi is e'.split(' '),
);

const isCoveredBy = ({ words, message }: CoverParams): boolean => {
  const said = wordSpansOf({ text: message });
  return words.every(({ word }) =>
    said.some(
      ({ word: other }) =>
        other === word ||
        (word.length >= STEM && other.startsWith(word)) ||
        (other.length >= STEM && word.startsWith(other)),
    ),
  );
};

export const falseStartOf = ({
  before,
  message,
  isSaidAgain = false,
}: Params): 'corrected' | 'broken' | null => {
  const { lost, restart, end, isBroken, isCorrected, isExcused } = stopOf({ text: before });
  const last = lost.at(-1);
  const isOpenEnded =
    last !== undefined && OPEN_ENDS.has(before.slice(last.from, last.to).toLowerCase());
  const isRepeated =
    (isSaidAgain && last === undefined) ||
    (restart.length > 0 &&
      lost.length > restart.length &&
      restart.every(({ word }, index) => lost[index]?.word === word));
  const isStart = isBroken || isCorrected || isExcused || isRepeated;
  if (!isStart || lost.some(({ word }) => NEGATION.test(word))) {
    return null;
  }
  const kind = isCorrected ? 'corrected' : 'broken';
  const telling = lost.filter(
    ({ word }) => !COURTESY_WORDS.has(word) && !OPEN_ENDS.has(word) && !LIGHT.has(word),
  );
  if (isCoveredBy({ words: telling, message })) {
    return kind;
  }
  const isPartOfMore =
    hasPointer({ text: message }) ||
    lost.some(({ word }) => LINKS.has(word)) ||
    SENTENCE_END.test(before.slice(0, end));
  if (isPartOfMore) {
    return null;
  }
  const [opening] = lost.filter(({ word }) => !COURTESY_WORDS.has(word));
  const isFact =
    (!isOpenEnded && OPEN_ENDS.has(opening?.word ?? '')) ||
    lost.some(({ word }) => STATE_VERBS.has(word));
  return telling.length <= MOST_LOST && (isOpenEnded || (isCorrected && !isFact)) ? kind : null;
};
