import type { TextSpan } from '../../../shared/dictation/dictationTypes';
import { isSentenceStart } from '../isSentenceStart';
import { hasSecret } from './hasSecret';
import { isLearnableWord } from './isLearnableWord';
import { isOtherForm } from './isOtherForm';
import { isTermWord } from './isTermWord';
import { namesSecret } from './namesSecret';
import { pairedWordsOf, type PairedWord } from './pairedWordsOf';
import { textWordsOf } from './textWordsOf';
import { wordChangesOf } from './wordChangesOf';

type Params = {
  readonly value: string;
  readonly span: TextSpan;
  readonly heard: string;
  readonly left: string;
  readonly language: string;
  readonly everyday: ReadonlySet<string>;
};

type PairsParams = Pick<Params, 'value' | 'span' | 'left' | 'language'>;

type TermParams = Pick<Params, 'left' | 'everyday'> & {
  readonly pair: PairedWord;
};

const NOTHING: ReadonlyArray<string> = [];
const NO_PAIRS: ReadonlyArray<PairedWord> = [];

const pairsLeftOf = ({ value, span, left, language }: PairsParams): ReadonlyArray<PairedWord> => {
  const from = textWordsOf({ text: value });
  const to = textWordsOf({ text: left });
  const first = from.findIndex((word) => word.end > span.start);
  const dictated = from.filter((word) => word.end > span.start && word.start < span.end).length;
  const last = first + dictated;
  const changes = wordChangesOf({ from, to });
  if (dictated === 0 || changes === null) {
    return NO_PAIRS;
  }
  const pairs: PairedWord[] = [];
  let changed = 0;
  for (const { fromStart, fromEnd, toStart, toEnd } of changes) {
    const isAddedOutside = fromStart === fromEnd && (fromStart <= first || fromStart >= last);
    if (isAddedOutside || (fromStart < fromEnd && (fromEnd <= first || fromStart >= last))) {
      continue;
    }
    const found =
      fromStart < first || fromEnd > last
        ? null
        : pairedWordsOf({
            heard: from.slice(fromStart, fromEnd),
            left: to.slice(toStart, toEnd),
            language,
            canStartLater: fromStart === first,
            canEndEarlier: fromEnd === last,
          });
    changed += found?.length ?? Math.max(fromEnd - fromStart, toEnd - toStart);
    pairs.push(...(found ?? NO_PAIRS));
  }
  return changed > Math.max(1, Math.floor(dictated / 3)) ? NO_PAIRS : pairs;
};

const isTerm = ({ pair, left, everyday }: TermParams): boolean => {
  const { heard } = pair;
  const { text: word, start } = pair.word;
  if (!isLearnableWord({ word }) || isOtherForm({ heard: heard.join(''), word })) {
    return false;
  }
  const isAtSentenceStart = isSentenceStart({ before: left.slice(0, start) });
  return isTermWord({ heard, word, isAtSentenceStart, everyday });
};

export const correctedWordsOf = ({
  value,
  span,
  heard,
  left,
  language,
  everyday,
}: Params): ReadonlyArray<string> => {
  if (left.trim() === '' || left === value) {
    return NOTHING;
  }
  if ([value, heard, left].some((text) => hasSecret({ text }) || namesSecret({ text }))) {
    return NOTHING;
  }
  const terms = pairsLeftOf({ value, span, left, language }).filter((pair) =>
    isTerm({ pair, left, everyday }),
  );
  return [...new Set(terms.map(({ word }) => word.text))];
};
