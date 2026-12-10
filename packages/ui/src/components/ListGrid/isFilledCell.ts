import type { ReactNode } from 'react';

type Params = {
  readonly cell: ReactNode;
};

export const isFilledCell = ({ cell }: Params): boolean =>
  cell !== null && cell !== undefined && cell !== false && cell !== '';
