import type { WeightRow } from './weightViewOf';

type Params = {
  readonly row: WeightRow;
};

export const weightRowLabelOf = ({ row }: Params): string =>
  row.name === row.version ? row.name : `${row.name} ${row.version}`;
