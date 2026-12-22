import { setLiveModels } from '@goodboy/core/providers';
import type { ProviderId } from '@goodboy/types';
import type { ListedModels } from './listedModelsSetting';

type Params = {
  readonly entries: ReadonlyArray<ListedModels>;
};

const LIVE_PROVIDERS: ReadonlyArray<ProviderId> = ['cursor', 'opencode'];

export const applyLiveModels = ({ entries }: Params): void => {
  for (const providerId of LIVE_PROVIDERS) {
    const entry = entries.find((candidate) => candidate.providerId === providerId);
    setLiveModels({ providerId, ids: entry === undefined ? [] : entry.ids });
  }
};
