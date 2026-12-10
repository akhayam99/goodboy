import { createContext } from 'react';

export type FitColumnsValue = {
  readonly shown: ReadonlySet<string>;
  readonly template: string;
  readonly gapPx: number;
  readonly edgePx: number;
};

export const FitColumnsContext = createContext<FitColumnsValue | null>(null);
