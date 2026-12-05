import { useMemo, useState } from 'react';
import type { TerminalCloseArm } from '../terminalCloseArmContext';

type ArmParams = {
  readonly id: string;
};

export const useTerminalCloseArm = (): TerminalCloseArm => {
  const [armedId, setArmedId] = useState<string | null>(null);
  return useMemo(
    () => ({
      armedId,
      arm: ({ id }: ArmParams) => setArmedId(id),
      disarm: () => setArmedId(null),
    }),
    [armedId],
  );
};
