import { useEffect, useState } from 'react';

export const MARK_AFTER_MS = 150;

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
    const wait = Math.max(0, startedAt + MARK_AFTER_MS - Date.now());
    const timer = setTimeout(() => setMarkedToken(token), wait);
    return () => clearTimeout(timer);
  }, [startedAt, token]);
  return token !== null && markedToken === token;
};
