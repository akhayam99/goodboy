import { COURTESY_WORDS } from './COURTESY_WORDS';
import { fillerSpansOf } from './fillerSpansOf';
import { OPEN_ENDS } from './OPEN_ENDS';
import { wordSpansOf, type WordSpan } from './wordSpansOf';

type Params = {
  readonly text: string;
};

type IndexParams = {
  readonly index: number;
};

type Correction = {
  readonly words: ReadonlyArray<string>;
  readonly isClear: boolean;
};

type Stop = {
  readonly lost: ReadonlyArray<WordSpan>;
  readonly restart: ReadonlyArray<WordSpan>;
  readonly end: number;
  readonly isBroken: boolean;
  readonly isCorrected: boolean;
  readonly isExcused: boolean;
};

const BREAK = /\.\.|[\u2026\u2013\u2014]|-(?:\s|$)/u;
const PAUSE = /[,;.\u2026\u2013\u2014-]/u;

const CORRECTIONS: ReadonlyArray<Correction> = [
  { words: ['no'], isClear: true },
  { words: ['anzi'], isClear: true },
  { words: ['i', 'mean'], isClear: true },
  { words: ['i', 'meant'], isClear: true },
  { words: ['volevo', 'dire'], isClear: true },
  { words: ['scusa'], isClear: false },
  { words: ['scusami'], isClear: false },
  { words: ['sorry'], isClear: false },
  { words: ['wait'], isClear: false },
  { words: ['aspetta'], isClear: false },
  { words: ['cioe'], isClear: false },
];

export const stopOf = ({ text }: Params): Stop => {
  const fillers = fillerSpansOf({ text });
  const words = wordSpansOf({ text }).filter(
    ({ from }) => !fillers.some((filler) => filler.from === from),
  );
  const gapAfter = ({ index }: IndexParams): string =>
    text.slice(words[index]?.to ?? 0, words[index + 1]?.from ?? text.length);
  const isStoppedAfter = ({ index }: IndexParams): boolean => {
    const from = words[index]?.to ?? 0;
    const to = words[index + 1]?.from ?? text.length;
    const isHesitating = fillers.some((filler) => filler.from >= from && filler.to <= to);
    return isHesitating || BREAK.test(gapAfter({ index }));
  };
  const correctionBefore = ({ index }: IndexParams): Correction | undefined => {
    const found = CORRECTIONS.find(
      ({ words: marks }) =>
        marks.length <= index &&
        marks.every((mark, place) => words[index - marks.length + place]?.word === mark),
    );
    const start = index - (found?.words.length ?? 0);
    const gap = start > 0 ? gapAfter({ index: start - 1 }) : text.slice(0, words[0]?.from);
    const isApart =
      !gap.includes(':') &&
      (gap === '' || PAUSE.test(gap) || OPEN_ENDS.has(words[start - 1]?.word ?? ''));
    return isApart ? found : undefined;
  };
  let end = words.length;
  while (
    end > 0 &&
    COURTESY_WORDS.has(words[end - 1]?.word ?? '') &&
    !isStoppedAfter({ index: end - 1 })
  ) {
    end -= 1;
  }
  const restart = words.slice(end);
  let isBroken = end > 0 && isStoppedAfter({ index: end - 1 });
  let isCorrected = false;
  let isExcused = false;
  let found = correctionBefore({ index: end });
  while (found !== undefined) {
    isCorrected = isCorrected || found.isClear;
    isExcused = isExcused || !found.isClear;
    end -= found.words.length;
    isBroken = isBroken || (end > 0 && isStoppedAfter({ index: end - 1 }));
    found = correctionBefore({ index: end });
  }
  return {
    lost: words.slice(0, end),
    restart,
    end: words[end]?.from ?? text.length,
    isBroken,
    isCorrected,
    isExcused,
  };
};
