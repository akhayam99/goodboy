export type PassageSpan = {
  readonly from: number;
  readonly to: number;
};

type Params = {
  readonly at: number;
  readonly sizes: ReadonlyArray<number>;
  readonly taken: ReadonlyArray<PassageSpan>;
  readonly chars: number;
};

type RowParams = { readonly row: number };

type GrowParams = {
  readonly span: PassageSpan;
  readonly size: number;
};

export const passageSpanOf = ({ at, sizes, taken, chars }: Params): PassageSpan => {
  const isFree = ({ row }: RowParams): boolean =>
    sizes[row] !== undefined && !taken.some((span) => row >= span.from && row <= span.to);
  const grown = ({ span, size }: GrowParams): PassageSpan => {
    const after = span.to + 1;
    const before = span.from - 1;
    const sides = after - at <= at - before ? [after, before] : [before, after];
    const next = sides.find((row) => isFree({ row }) && size + (sizes[row] ?? 0) <= chars);
    return next === undefined
      ? span
      : grown({
          span: { from: Math.min(span.from, next), to: Math.max(span.to, next) },
          size: size + (sizes[next] ?? 0),
        });
  };
  return grown({ span: { from: at, to: at }, size: sizes[at] ?? 0 });
};
