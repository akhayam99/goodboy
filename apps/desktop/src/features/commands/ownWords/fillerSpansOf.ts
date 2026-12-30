import { isQuotedAt } from './isQuotedAt';
import { quotedSpansOf } from './quotedSpansOf';

type Params = {
  readonly text: string;
};

type FillerSpan = {
  readonly from: number;
  readonly to: number;
};

const FILLER =
  /(?<![\p{L}\p{N}_-])(?:e+h+m+|u+h+m*|e+r+m+|h+m+|m{3,}|ä+h+m*|e+u+h+|um(?=\s?(?:,|\u2026|\.\.)))(?![\p{L}\p{N}_-]|\.[\p{L}\p{N}])/giu;
const SENTENCE_START = /(?:^|[.!?\u2026])\s*$/u;

export const fillerSpansOf = ({ text }: Params): ReadonlyArray<FillerSpan> => {
  const quoted = quotedSpansOf({ text });
  return [...text.matchAll(FILLER)]
    .filter(({ 0: filler, index }) => {
      const isLower = filler === filler.toLowerCase();
      const isOpening =
        filler.slice(1) === filler.slice(1).toLowerCase() &&
        SENTENCE_START.test(text.slice(Math.max(0, index - 8), index));
      return (isLower || isOpening) && !isQuotedAt({ at: index, quoted });
    })
    .map((match) => ({ from: match.index, to: match.index + match[0].length }));
};
