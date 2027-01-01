import type { StoreApi } from 'zustand/vanilla';
import { countPerf } from '../../../shared/lib/countPerf';
import { PERF_COUNT_NAMES } from '../../../shared/lib/perfCountNames';

type Keys = ReadonlySet<PropertyKey> | null;

type Listener = {
  readonly notify: () => void;
  readonly keys: Set<PropertyKey>;
  isOnEveryWrite: boolean;
  isStopped: boolean;
};

type ListenParams = {
  readonly notify: () => void;
  readonly keys: Keys;
};

type AddParams = {
  readonly keys: Keys;
};

type ForgetParams = {
  readonly listener: Listener;
};

type FollowParams = AddParams & ForgetParams;

export type KeyedListener = {
  readonly add: (params: AddParams) => void;
  readonly stop: () => void;
};

export type KeyedListeners = {
  readonly listen: (params: ListenParams) => KeyedListener;
};

type Params<S extends object> = {
  readonly api: StoreApi<S>;
};

type WriteParams = {
  readonly now: object;
  readonly before: object;
};

const createKeyedListeners = <S extends object>({ api }: Params<S>): KeyedListeners => {
  const byKey = new Map<PropertyKey, Set<Listener>>();
  const onEveryWrite = new Set<Listener>();
  let listening = 0;
  let stopStore: (() => void) | null = null;

  const wake = ({ now, before }: WriteParams): void => {
    const woken = new Set(onEveryWrite);
    for (const [key, listeners] of byKey) {
      if (Object.is(Reflect.get(now, key), Reflect.get(before, key))) {
        continue;
      }
      for (const listener of listeners) {
        woken.add(listener);
      }
    }
    countPerf({ name: PERF_COUNT_NAMES.selectorsWoken, amount: woken.size });
    for (const listener of woken) {
      if (!listener.isStopped) {
        listener.notify();
      }
    }
  };

  const follow = ({ listener, keys }: FollowParams): void => {
    if (keys === null) {
      listener.isOnEveryWrite = true;
      onEveryWrite.add(listener);
      return;
    }
    for (const key of keys) {
      if (listener.keys.has(key)) {
        continue;
      }
      listener.keys.add(key);
      const listeners = byKey.get(key) ?? new Set<Listener>();
      listeners.add(listener);
      byKey.set(key, listeners);
    }
  };

  const forget = ({ listener }: ForgetParams): void => {
    onEveryWrite.delete(listener);
    for (const key of listener.keys) {
      const listeners = byKey.get(key);
      listeners?.delete(listener);
      if (listeners?.size === 0) {
        byKey.delete(key);
      }
    }
  };

  return {
    listen: ({ notify, keys }) => {
      const listener: Listener = {
        notify,
        keys: new Set(),
        isOnEveryWrite: false,
        isStopped: false,
      };
      listening += 1;
      stopStore ??= api.subscribe((now, before) => wake({ now, before }));
      follow({ listener, keys });
      return {
        add: ({ keys: more }) => {
          if (!listener.isStopped && !listener.isOnEveryWrite) {
            follow({ listener, keys: more });
          }
        },
        stop: () => {
          if (listener.isStopped) {
            return;
          }
          listener.isStopped = true;
          forget({ listener });
          listening -= 1;
          if (listening === 0 && stopStore !== null) {
            stopStore();
            stopStore = null;
          }
        },
      };
    },
  };
};

const listenersByApi = new WeakMap<object, KeyedListeners>();

export const keyedListenersOf = <S extends object>({ api }: Params<S>): KeyedListeners => {
  const known = listenersByApi.get(api);
  if (known !== undefined) {
    return known;
  }
  const created = createKeyedListeners({ api });
  listenersByApi.set(api, created);
  return created;
};
