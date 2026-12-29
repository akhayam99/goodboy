import type { ProviderId } from '@goodboy/types';
import { MODEL_CATALOGS } from '../catalogs';
import { readCustomModelsKeptOff } from '../custom/customCatalog';
import type { HiddenModels } from '../modelVisibility';
import { newestModelKeys } from './newestModelKeys';

const PROVIDERS = Object.keys(MODEL_CATALOGS).filter(
  (id): id is ProviderId => id in MODEL_CATALOGS,
);

export const defaultHiddenModels = (): HiddenModels =>
  Object.fromEntries(
    PROVIDERS.flatMap((provider) => {
      const newest = newestModelKeys({ provider });
      const keptOff = readCustomModelsKeptOff();
      const off = MODEL_CATALOGS[provider]
        .map((model) => model.key)
        .filter((key) => !newest.includes(key) || keptOff.includes(key));
      return off.length === 0 ? [] : [[provider, off]];
    }),
  );
