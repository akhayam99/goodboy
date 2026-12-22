import { setSetting } from '@goodboy/db';
import { tauriDatabase } from '../../../shared/lib/db';
import { createSerialQueue } from '../../runtime/state-writes/serialQueue';
import type { SliceDeps } from '../../slice-types';
import { applyLiveModels } from './applyLiveModels';
import { SETTING_LISTED_MODELS, type ListedModels } from './listedModelsSetting';

type ChangeParams = {
  readonly current: ReadonlyArray<ListedModels>;
};

export type ListedModelsChange = (params: ChangeParams) => ReadonlyArray<ListedModels> | null;

type WriteParams = {
  readonly change: ListedModelsChange;
};

export type ListedModelsWrite = (params: WriteParams) => Promise<void>;

export const listedModelsWriter = ({ set, get }: SliceDeps): ListedModelsWrite => {
  const queue = createSerialQueue();
  return ({ change }) =>
    queue.run({
      key: SETTING_LISTED_MODELS,
      task: async () => {
        const next = change({ current: get().listedModels });
        if (next === null) {
          return;
        }
        await setSetting(tauriDatabase, SETTING_LISTED_MODELS, JSON.stringify(next));
        applyLiveModels({ entries: next });
        set({ listedModels: next });
      },
    });
};
