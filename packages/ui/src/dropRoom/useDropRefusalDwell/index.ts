import { useEffect, useState } from 'react';

type Params = {
  readonly key: string | null;
};

const DROP_REFUSAL_DWELL_MS = 300;

export const useDropRefusalDwell = ({ key }: Params): boolean => {
  const [settled, setSettled] = useState<string | null>(null);
  useEffect(() => {
    if (key === null) {
      return undefined;
    }
    const timer = setTimeout(() => setSettled(key), DROP_REFUSAL_DWELL_MS);
    return () => {
      clearTimeout(timer);
      setSettled(null);
    };
  }, [key]);
  return key !== null && settled === key;
};
