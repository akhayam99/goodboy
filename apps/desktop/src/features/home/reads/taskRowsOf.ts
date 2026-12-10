import type { NewTaskRow } from '../../inbox/newTaskRow';

type Params = {
  readonly rows: ReadonlyArray<NewTaskRow>;
  readonly limit: number;
};

export type TaskRow = NewTaskRow;

export type TaskRows = Readonly<{
  total: number;
  errorCount: number;
  rows: ReadonlyArray<TaskRow>;
  errorRows: ReadonlyArray<TaskRow>;
}>;

export const taskRowsOf = ({ rows, limit }: Params): TaskRows => {
  const errors = rows.filter((row) => row.isError);
  const cap = Math.max(0, limit);
  return {
    total: rows.length,
    errorCount: errors.length,
    rows: rows.slice(0, cap),
    errorRows: errors.slice(0, cap),
  };
};
