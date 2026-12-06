import type { ReactNode } from 'react';
import { DockIntakeContext, type DockIntakeSource } from '../dockIntake';

type Props = {
  readonly source: DockIntakeSource;
  readonly children: ReactNode;
};

export const DockIntakeHost = ({ source, children }: Props) => (
  <DockIntakeContext.Provider value={source}>{children}</DockIntakeContext.Provider>
);
