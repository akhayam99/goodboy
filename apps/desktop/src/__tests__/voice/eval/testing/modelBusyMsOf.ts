export type ModelSpan = {
  readonly from: number;
  readonly to: number;
};

type Params = {
  readonly spans: ReadonlyArray<ModelSpan>;
  readonly from: number;
  readonly to: number;
};

export const modelBusyMsOf = ({ spans, from, to }: Params): number => {
  const clipped = spans
    .map((span) => ({ from: Math.max(span.from, from), to: Math.min(span.to, to) }))
    .filter((span) => span.to > span.from)
    .sort((a, b) => a.from - b.from);
  let busy = 0;
  let reach = from;
  for (const span of clipped) {
    const start = Math.max(span.from, reach);
    if (span.to > start) {
      busy += span.to - start;
      reach = span.to;
    }
  }
  return busy;
};
