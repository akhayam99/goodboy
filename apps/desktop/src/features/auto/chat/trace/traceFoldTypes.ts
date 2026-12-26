import type { TraceItem, TraceNodeItem } from './traceTypes';

export type TraceFoldKind = 'done' | 'waiting';

export type TraceFoldRow = Readonly<{
  kind: 'fold';
  key: string;
  foldKind: TraceFoldKind;
  label: string;
  items: ReadonlyArray<TraceNodeItem>;
}>;

export type TraceRow = TraceFoldRow | Readonly<{ kind: 'item'; item: TraceItem }>;
