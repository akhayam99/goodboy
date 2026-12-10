import type { TraceColumnKey } from './traceColumns';

type Params = {
  readonly key: TraceColumnKey;
};

const CELL_CLASS: Readonly<Record<TraceColumnKey, string>> = {
  mark: 'flex items-center justify-center',
  step: 'tabular-nums text-faint-foreground',
  role: 'flex min-w-0 items-center gap-1 text-muted-foreground',
  line: 'min-w-0',
  model: 'min-w-0',
  time: 'flex min-w-0 justify-end tabular-nums text-faint-foreground',
  cost: 'text-right tabular-nums text-faint-foreground',
  state: 'min-w-0 whitespace-nowrap',
};

export const traceCellClassOf = ({ key }: Params): string => CELL_CLASS[key];
