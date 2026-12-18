import { UNTRUSTED_CAPS } from './untrustedCaps';
import type { UntrustedRead } from './untrustedRead';

type Entry = {
  readonly at: number;
  readonly stamp: string;
  readonly read: UntrustedRead;
};

type GetParams = {
  readonly key: string;
  readonly stamp: string;
  readonly now: number;
};

type KeyParams = {
  readonly key: string;
};

type FinishParams = {
  readonly key: string;
  readonly token: number;
  readonly stamp: string;
  readonly read: UntrustedRead;
  readonly now: number;
};

const entries = new Map<string, Entry>();
const latest = new Map<string, number>();
let counter = 0;

export const untrustedCache = {
  get: ({ key, stamp, now }: GetParams): UntrustedRead | null => {
    const entry = entries.get(key);
    return entry !== undefined && entry.stamp === stamp && now - entry.at < UNTRUSTED_CAPS.cacheMs
      ? entry.read
      : null;
  },
  isLoading: ({ key }: KeyParams): boolean => latest.has(key),
  begin: ({ key }: KeyParams): number => {
    counter += 1;
    latest.set(key, counter);
    return counter;
  },
  finish: ({ key, token, stamp, read, now }: FinishParams): boolean => {
    if (latest.get(key) !== token) {
      return false;
    }
    latest.delete(key);
    entries.set(key, { at: now, stamp, read });
    return true;
  },
  fail: ({ key, token }: Pick<FinishParams, 'key' | 'token'>): void => {
    if (latest.get(key) === token) {
      latest.delete(key);
    }
  },
  clear: (): void => {
    entries.clear();
    latest.clear();
  },
};
