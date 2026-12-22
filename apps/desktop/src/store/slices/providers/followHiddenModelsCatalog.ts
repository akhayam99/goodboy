import { followCatalogHidden, parseHiddenModels, parseSeenModels } from '@goodboy/core/providers';
import {
  SETTING_HIDDEN_MODELS,
  SETTING_HIDDEN_MODELS_SEEN,
} from '../../../features/settings/settings';
import type { GetFn } from './types';

type Params = {
  readonly get: GetFn;
};

export const followHiddenModelsCatalog = ({ get }: Params) => {
  return async (): Promise<void> => {
    const settings = get().settings ?? {};
    const rawHidden = settings[SETTING_HIDDEN_MODELS] ?? null;
    const rawSeen = settings[SETTING_HIDDEN_MODELS_SEEN] ?? null;
    const hidden = parseHiddenModels(rawHidden);
    const followed = followCatalogHidden({
      hidden,
      seen: parseSeenModels({ raw: rawSeen }),
      keep: {},
    });
    const nextSeen = JSON.stringify(followed.seen);
    const nextHidden = JSON.stringify(followed.hidden);
    if (rawHidden !== null && nextHidden !== JSON.stringify(hidden)) {
      await get().saveSetting(SETTING_HIDDEN_MODELS, nextHidden);
    }
    if (nextSeen !== rawSeen) {
      await get().saveSetting(SETTING_HIDDEN_MODELS_SEEN, nextSeen);
    }
  };
};
