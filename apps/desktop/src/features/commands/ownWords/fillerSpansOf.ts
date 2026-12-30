type Params = {
  readonly text: string;
};

type FillerSpan = {
  readonly from: number;
  readonly to: number;
};

const FILLER =
  /(?<![\p{L}\p{N}_-])(?:e+h+m+|u+h+m*|e+r+m+|h+m+|m{3,}|ä+h+m*|e+u+h+|um(?=\s?(?:,|\u2026|\.\.)))(?![\p{L}\p{N}_-])/giu;

export const fillerSpansOf = ({ text }: Params): ReadonlyArray<FillerSpan> =>
  [...text.matchAll(FILLER)].map((match) => ({
    from: match.index,
    to: match.index + match[0].length,
  }));
