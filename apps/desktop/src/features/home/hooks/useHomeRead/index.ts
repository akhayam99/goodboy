import { useCallback, useEffect, useRef, useState } from 'react';
import { useAppStore } from '../../../../store';
import { CHECK_STATE } from '../../../../store/slices/notifications/errorRecovery';

type Params<Value> = {
  readonly load: () => Promise<Value>;
  readonly failureTitle: string;
  readonly coalesceKey: string;
  readonly reloadKey: string;
};

export type HomeRead<Value> =
  | Readonly<{ status: 'loading'; retry: () => void }>
  | Readonly<{ status: 'failed'; retry: () => void }>
  | Readonly<{ status: 'ready'; value: Value; isStale: boolean; retry: () => void }>;

type State<Value> =
  | Readonly<{ status: 'loading' }>
  | Readonly<{ status: 'failed' }>
  | Readonly<{ status: 'ready'; value: Value; isStale: boolean }>;

export const useHomeRead = <Value>({
  load,
  failureTitle,
  coalesceKey,
  reloadKey,
}: Params<Value>): HomeRead<Value> => {
  const [state, setState] = useState<State<Value>>({ status: 'loading' });
  const latestRef = useRef(0);
  const loadRef = useRef(load);
  loadRef.current = load;

  const run = useCallback(async (): Promise<void> => {
    latestRef.current += 1;
    const mine = latestRef.current;
    try {
      const value = await loadRef.current();
      if (mine === latestRef.current) {
        setState({ status: 'ready', value, isStale: false });
      }
    } catch (error) {
      if (mine !== latestRef.current) {
        return;
      }
      setState((previous) =>
        previous.status === 'ready' ? { ...previous, isStale: true } : { status: 'failed' },
      );
      await useAppStore.getState().reportError({
        recovery: CHECK_STATE,
        title: failureTitle,
        error,
        coalesceKey,
      });
    }
  }, [coalesceKey, failureTitle]);

  useEffect(() => {
    void run();
    return () => {
      latestRef.current += 1;
    };
  }, [run, reloadKey]);

  const retry = useCallback((): void => {
    setState({ status: 'loading' });
    void run();
  }, [run]);

  return { ...state, retry };
};
