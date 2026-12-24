import { useEffect, useState } from 'react';

type Params = {
  readonly waitKey: string | null;
};

const SLOW_AFTER_MS = 20_000;

export const useIsSlow = ({ waitKey }: Params): boolean => {
  const [slowKey, setSlowKey] = useState<string | null>(null);

  useEffect(() => {
    setSlowKey(null);
    if (waitKey === null) {
      return undefined;
    }
    const timer = setTimeout(() => setSlowKey(waitKey), SLOW_AFTER_MS);
    return () => clearTimeout(timer);
  }, [waitKey]);

  return waitKey !== null && slowKey === waitKey;
};
