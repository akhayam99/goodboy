import { createContext } from 'react';

type ArmParams = {
  readonly id: string;
};

export type TerminalCloseArm = {
  readonly armedId: string | null;
  readonly arm: (params: ArmParams) => void;
  readonly disarm: () => void;
};

export const TerminalCloseArmContext = createContext<TerminalCloseArm | null>(null);
