import { createContext } from 'react';

type PidParams = {
  readonly pid: number;
};

export type MonitorSelection = {
  readonly selected: ReadonlySet<number>;
  readonly toggle: (params: PidParams) => void;
};

export const MonitorSelectionContext = createContext<MonitorSelection | null>(null);
