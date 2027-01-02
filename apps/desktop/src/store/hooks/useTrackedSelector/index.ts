import { useCallback, useRef, useSyncExternalStore } from 'react';
import type { StoreApi } from 'zustand/vanilla';
import { keyedListenersOf, type KeyedListener } from './keyedListenersOf';
import { runTracked } from './runTracked';

type Reads = ReadonlyMap<PropertyKey, unknown>;

type Memo<S extends object, U> = {
  readonly selector: (state: S) => U;
  readonly value: U;
  readonly reads: Reads | null;
  readonly wholeState: S | null;
};

type ReadsParams<S extends object> = {
  readonly keys: ReadonlySet<PropertyKey>;
  readonly state: S;
};

const readsOf = <S extends object>({ keys, state }: ReadsParams<S>): Reads =>
  new Map([...keys].map((key) => [key, Reflect.get(state, key)]));

type CurrentParams<S extends object, U> = {
  readonly memo: Memo<S, U>;
  readonly state: S;
};

const isStillCurrent = <S extends object, U>({ memo, state }: CurrentParams<S, U>): boolean => {
  if (memo.reads === null) {
    return memo.wholeState === state;
  }
  for (const [key, value] of memo.reads) {
    if (!Object.is(value, Reflect.get(state, key))) {
      return false;
    }
  }
  return true;
};

type Params<S extends object, U> = {
  readonly api: StoreApi<S>;
  readonly selector: (state: S) => U;
};

export const useTrackedSelector = <S extends object, U>({ api, selector }: Params<S, U>): U => {
  const memoRef = useRef<Memo<S, U> | null>(null);
  const listenerRef = useRef<KeyedListener | null>(null);
  const getSnapshot = useCallback((): U => {
    const state = api.getState();
    const memo = memoRef.current;
    if (memo !== null && memo.selector === selector && isStillCurrent({ memo, state })) {
      return memo.value;
    }
    const { value, keys } = runTracked({ selector, state });
    memoRef.current = {
      selector,
      value,
      reads: keys === null ? null : readsOf({ keys, state }),
      wholeState: keys === null ? state : null,
    };
    listenerRef.current?.add({ keys });
    return value;
  }, [api, selector]);
  const subscribe = useCallback(
    (notify: () => void): (() => void) => {
      const listener = keyedListenersOf({ api }).listen({
        notify,
        keys: memoRef.current?.reads?.keys() ?? null,
      });
      listenerRef.current = listener;
      return () => {
        listener.stop();
        if (listenerRef.current === listener) {
          listenerRef.current = null;
        }
      };
    },
    [api],
  );
  return useSyncExternalStore(subscribe, getSnapshot, () => selector(api.getInitialState()));
};
