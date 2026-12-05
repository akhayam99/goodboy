import { getSetting } from '@goodboy/db';
import { isRecord } from '@goodboy/types/helpers';
import { tauriDatabase } from '../../shared/lib/db';
import { SETTING_REPO_TRUST_ENTRIES } from './repoTrustKeys';
import type { TrustEntry } from './types';

type ValueParams = {
  readonly value: unknown;
};

type RawParams = {
  readonly raw: string;
};

export type StoredTrustEntries = {
  readonly raw: string | null;
  readonly entries: ReadonlyArray<TrustEntry>;
};

const trustEntryOf = ({ value }: ValueParams): ReadonlyArray<TrustEntry> =>
  isRecord(value) &&
  typeof value.repoKey === 'string' &&
  typeof value.digest === 'string' &&
  typeof value.isTrusted === 'boolean'
    ? [{ repoKey: value.repoKey, digest: value.digest, isTrusted: value.isTrusted }]
    : [];

const parseTrustEntries = ({ raw }: RawParams): ReadonlyArray<TrustEntry> => {
  try {
    const parsed: unknown = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.flatMap((value: unknown) => trustEntryOf({ value })) : [];
  } catch {
    return [];
  }
};

export const readTrustEntries = async (): Promise<StoredTrustEntries> => {
  const raw = await getSetting(tauriDatabase, SETTING_REPO_TRUST_ENTRIES);
  if (raw === null) {
    return { raw, entries: [] };
  }
  return { raw, entries: parseTrustEntries({ raw }) };
};
