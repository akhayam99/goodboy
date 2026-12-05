import { setSetting } from '@goodboy/db';
import { invokeCommand } from '../../shared/lib/invokeCommand';
import { tauriDatabase } from '../../shared/lib/db';
import { createSerialQueue } from '../../store/runtime/state-writes/serialQueue';
import { readTrustEntries } from './readTrustEntries';
import { SETTING_REPO_TRUST_ENTRIES } from './repoTrustKeys';
import type { TrustEntry } from './types';

const queue = createSerialQueue();

type ChangeParams = {
  readonly entries: ReadonlyArray<TrustEntry>;
};

type Params = {
  readonly change: (params: ChangeParams) => ReadonlyArray<TrustEntry>;
};

export const saveTrustEntries = ({ change }: Params): Promise<ReadonlyArray<TrustEntry>> =>
  queue.run({
    key: SETTING_REPO_TRUST_ENTRIES,
    task: async () => {
      const next = change({ entries: await readTrustEntries() });
      await setSetting(tauriDatabase, SETTING_REPO_TRUST_ENTRIES, JSON.stringify(next));
      await invokeCommand('repo_trust_apply', { entries: next });
      return next;
    },
  });
