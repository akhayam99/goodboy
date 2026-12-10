import type { TraceItem } from './traceTypes';

export type TraceFoldKind = 'done' | 'waiting' | 'all';

export type TraceFoldRow = Readonly<{
  kind: 'fold';
  key: string;
  foldKind: TraceFoldKind;
  label: string;
  isOpen: boolean;
}>;

export type TraceRow = TraceFoldRow | Readonly<{ kind: 'item'; item: TraceItem }>;

export type TraceToggleParams = {
  readonly key: string;
};
