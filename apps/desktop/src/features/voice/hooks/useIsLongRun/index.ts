import { useEffect, useState } from 'react';

type Params = {
  readonly runKey: string | null;
};

export const LONG_RUN_MS = 4_000;

export const useIsLongRun = ({ runKey }: Params): boolean => {
  const [longKey, setLongKey] = useState<string | null>(null);

  useEffect(() => {
    if (runKey === null) {
      return;
    }
    const timer = window.setTimeout(() => setLongKey(runKey), LONG_RUN_MS);
    return () => window.clearTimeout(timer);
  }, [runKey]);

  return runKey !== null && longKey === runKey;
};
