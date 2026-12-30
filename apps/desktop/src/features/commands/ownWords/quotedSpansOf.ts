type Params = {
  readonly text: string;
};

type QuotedSpan = {
  readonly from: number;
  readonly to: number;
};

const QUOTED =
  /"[^"]*(?:"|$)|`[^`]*(?:`|$)|\u201c[^\u201c\u201d]*|\u201e[^\u201c\u201d\u201e]*|\u00ab[^\u00ab\u00bb]*|(?<![\p{L}\p{N}])'[^']*'(?![\p{L}\p{N}])/gu;

export const quotedSpansOf = ({ text }: Params): ReadonlyArray<QuotedSpan> =>
  [...text.matchAll(QUOTED)].map((match) => ({
    from: match.index,
    to: match.index + match[0].length,
  }));
