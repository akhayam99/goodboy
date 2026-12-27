import type { TraceRow } from './traceOf';

type Params = {
  readonly rows: ReadonlyArray<TraceRow>;
};

export type DoneCounts = Readonly<{
  merged: number;
  stopped: number;
  unwritten: number;
  other: number;
}>;

export const doneCountsOf = ({ rows }: Params): DoneCounts => {
  const merged = rows.filter((row) => row.kind === 'request' && row.step === 'merged').length;
  const stopped = rows.filter((row) => row.kind === 'stopped').length;
  const unwritten = rows.filter((row) => row.kind === 'meeting' && row.reason === 'failed').length;
  return { merged, stopped, unwritten, other: rows.length - merged - stopped - unwritten };
};
