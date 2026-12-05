import { insertSettingIfAbsent, replaceSettingIfUnchanged } from '@goodboy/db';
import { invokeCommand } from '../../shared/lib/invokeCommand';
import { tauriDatabase } from '../../shared/lib/db';
import { createSerialQueue } from '../../store/runtime/state-writes/serialQueue';
import { readTrustEntries } from './readTrustEntries';
import { SETTING_REPO_TRUST_ENTRIES } from './repoTrustKeys';
import type { TrustEntry } from './types';

const queue = createSerialQueue();

const MAX_ATTEMPTS = 2;

type ChangeParams = {
  readonly entries: ReadonlyArray<TrustEntry>;
};

type Params = {
  readonly change: (params: ChangeParams) => ReadonlyArray<TrustEntry>;
};

const trySwap = async ({ change }: Params): Promise<ReadonlyArray<TrustEntry> | null> => {
  const { raw, entries } = await readTrustEntries();
  const next = change({ entries });
  const db = tauriDatabase;
  const key = SETTING_REPO_TRUST_ENTRIES;
  const value = JSON.stringify(next);
  const isWritten =
    raw === null
      ? await insertSettingIfAbsent({ db, key, value })
      : await replaceSettingIfUnchanged(db, { key, expected: raw, value });
  return isWritten ? next : null;
};

const swap = async ({ change }: Params): Promise<ReadonlyArray<TrustEntry>> => {
  for (let tries = 0; tries < MAX_ATTEMPTS; tries += 1) {
    const next = await trySwap({ change });
    if (next !== null) {
      return next;
    }
  }
  throw new Error('Another window changed the trusted repositories at the same time. Try again.');
};

export const saveTrustEntries = ({ change }: Params): Promise<ReadonlyArray<TrustEntry>> =>
  queue.run({
    key: SETTING_REPO_TRUST_ENTRIES,
    task: async () => {
      const next = await swap({ change });
      await invokeCommand('repo_trust_apply');
      return next;
    },
  });
