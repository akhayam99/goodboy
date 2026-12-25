import { isShown } from './isShown';
import type { FindSource } from './types';

const sources: Array<FindSource> = [];
const listeners = new Set<() => void>();

type RegisterParams = {
  readonly source: FindSource;
};

type SubscribeParams = {
  readonly listener: () => void;
};

const tellListeners = (): void => {
  for (const listener of listeners) {
    listener();
  }
};

const register = ({ source }: RegisterParams): (() => void) => {
  sources.push(source);
  tellListeners();
  return () => {
    const index = sources.indexOf(source);
    if (index !== -1) {
      sources.splice(index, 1);
      tellListeners();
    }
  };
};

const listenToSources = ({ listener }: SubscribeParams): (() => void) => {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
};

const current = (): FindSource | null =>
  [...sources].reverse().find((source) => {
    const element = source.root();
    return element !== null && isShown({ element });
  }) ?? null;

export const findSources = { register, listen: listenToSources, current };
