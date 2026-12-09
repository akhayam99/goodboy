import type { ProviderId } from '@goodboy/types';
import { MODEL_CATALOGS } from '../catalogs';
import type { HiddenModels } from '../modelVisibility';
import { newestModelKeys } from './newestModelKeys';

const PROVIDERS = Object.keys(MODEL_CATALOGS).filter(
  (id): id is ProviderId => id in MODEL_CATALOGS,
);

export const defaultHiddenModels = (): HiddenModels =>
  Object.fromEntries(
    PROVIDERS.flatMap((provider) => {
      const newest = newestModelKeys({ provider });
      const older = MODEL_CATALOGS[provider]
        .map((model) => model.key)
        .filter((key) => !newest.includes(key));
      return older.length === 0 ? [] : [[provider, older]];
    }),
  );
