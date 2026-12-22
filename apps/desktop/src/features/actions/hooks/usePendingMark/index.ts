import { useEffect, useState } from 'react';
import { markWaitOf } from '../../../../shared/lib/markWaitOf';

type Params = {
  readonly startedAt: number | null;
  readonly token: number | null;
};

export const usePendingMark = ({ startedAt, token }: Params): boolean => {
  const [markedToken, setMarkedToken] = useState<number | null>(null);
  useEffect(() => {
    if (startedAt === null || token === null) {
      setMarkedToken(null);
      return undefined;
    }
    const wait = markWaitOf({ startedAt, now: Date.now() });
    const timer = setTimeout(() => setMarkedToken(token), wait);
    return () => clearTimeout(timer);
  }, [startedAt, token]);
  return token !== null && markedToken === token;
};
