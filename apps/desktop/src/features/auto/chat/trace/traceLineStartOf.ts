import { TRACE_COLUMNS } from './traceColumns';

type Params = {
  readonly shown: ReadonlySet<string>;
};

export const traceLineStartOf = ({ shown }: Params): number => {
  const before = TRACE_COLUMNS.slice(
    0,
    TRACE_COLUMNS.findIndex((column) => column.key === 'line'),
  );
  return before.filter((column) => shown.has(column.key)).length + 1;
};
