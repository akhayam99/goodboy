import { useState } from 'react';

export type RowArrival = Readonly<{
  id: string;
  isSettled: boolean;
}>;

type Params = {
  readonly rows: ReadonlyArray<RowArrival>;
};

export type RowArrivals = Readonly<{
  presentIds: ReadonlySet<string>;
  settledIds: ReadonlySet<string>;
}>;

export const useRowArrivals = ({ rows }: Params): RowArrivals => {
  const [arrivals] = useState<RowArrivals>(() => ({
    presentIds: new Set(rows.map((row) => row.id)),
    settledIds: new Set(rows.filter((row) => row.isSettled).map((row) => row.id)),
  }));
  return arrivals;
};
