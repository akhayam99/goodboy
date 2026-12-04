import type { TraceItem, TraceNodeState } from './traceTypes';

export type TraceFoldKind = 'done' | 'waiting' | 'all';

export type TraceFoldRow = Readonly<{
  kind: 'fold';
  key: string;
  foldKind: TraceFoldKind;
  label: string;
  bar: ReadonlyArray<TraceNodeState>;
  isOpen: boolean;
}>;

export type TraceRow = TraceFoldRow | Readonly<{ kind: 'item'; item: TraceItem }>;

export type TraceToggleParams = {
  readonly key: string;
};
