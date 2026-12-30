import { useCallback, useEffect, useRef, useState } from 'react';

export type KeyedRead<T> = {
  readonly status: 'idle' | 'loading' | 'failed' | 'done';
  readonly value: T | null;
  readonly retry: () => void;
};

type Params<T> = {
  readonly key: string | null;
  readonly run: () => Promise<T>;
};

type Settled<T> = {
  readonly key: string;
  readonly value: T | null;
  readonly isFailed: boolean;
};

export const useKeyedRead = <T>({ key, run }: Params<T>): KeyedRead<T> => {
  const [settled, setSettled] = useState<Settled<T> | null>(null);
  const [attempt, setAttempt] = useState(0);
  const runRef = useRef(run);
  runRef.current = run;

  useEffect(() => {
    if (key === null) {
      return;
    }
    let isLate = false;
    setSettled(null);
    void runRef
      .current()
      .then((value) => {
        if (!isLate) {
          setSettled({ key, value, isFailed: false });
        }
      })
      .catch(() => {
        if (!isLate) {
          setSettled({ key, value: null, isFailed: true });
        }
      });
    return () => {
      isLate = true;
    };
  }, [key, attempt]);

  const retry = useCallback(() => setAttempt((count) => count + 1), []);

  if (key === null) {
    return { status: 'idle', value: null, retry };
  }
  if (settled === null || settled.key !== key) {
    return { status: 'loading', value: null, retry };
  }
  return { status: settled.isFailed ? 'failed' : 'done', value: settled.value, retry };
};
