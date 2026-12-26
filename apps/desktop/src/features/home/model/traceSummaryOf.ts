import type { SentencePart } from './homeSentenceOf';
import type { TraceRow } from './traceOf';

type Params = {
  readonly rows: ReadonlyArray<TraceRow>;
};

export type TraceSummaryPart = Readonly<{
  text: string;
  tone: SentencePart['tone'] | 'merged' | 'danger';
}>;

export const traceSummaryOf = ({ rows }: Params): ReadonlyArray<TraceSummaryPart> => {
  const merged = rows.filter((row) => row.kind === 'request' && row.step === 'merged').length;
  const stopped = rows.filter(
    (row) => row.kind === 'stopped' || (row.kind === 'meeting' && row.reason === 'failed'),
  ).length;
  const other = rows.length - merged - stopped;
  const parts: ReadonlyArray<TraceSummaryPart> = [
    ...(merged === 0 ? [] : [{ text: `${merged} merged`, tone: 'merged' as const }]),
    ...(other === 0
      ? []
      : [{ text: merged === 0 ? `${other} done` : `${other} more done`, tone: null }]),
    ...(stopped === 0 ? [] : [{ text: `${stopped} stopped`, tone: 'danger' as const }]),
  ];
  return parts;
};
