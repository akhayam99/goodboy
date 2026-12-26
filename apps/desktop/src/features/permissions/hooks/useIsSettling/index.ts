import { useEffect, useState } from 'react';

const ASK_SETTLE_MS = 400;

type Params = {
  readonly key: string;
  readonly isSettledAtStart: boolean;
};

export const useIsSettling = ({ key, isSettledAtStart }: Params): boolean => {
  const [settledKey, setSettledKey] = useState(isSettledAtStart ? key : null);
  useEffect(() => {
    const timer = setTimeout(() => setSettledKey(key), ASK_SETTLE_MS);
    return () => clearTimeout(timer);
  }, [key]);
  return settledKey !== key;
};
