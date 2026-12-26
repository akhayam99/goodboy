import { useEffect, useState } from 'react';

type Params = {
  readonly key: string | null;
};

const SETTLE_MS = 400;

export const useSettledKey = ({ key }: Params): boolean => {
  const [settledKey, setSettledKey] = useState<string | null>(null);
  useEffect(() => {
    if (key === null) {
      setSettledKey(null);
      return;
    }
    const timer = setTimeout(() => setSettledKey(key), SETTLE_MS);
    return () => clearTimeout(timer);
  }, [key]);
  return key !== null && settledKey === key;
};
