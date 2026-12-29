import type { CatalogModel, ModelKey, ProviderId } from '@goodboy/types';
import { MODEL_CATALOGS } from '../catalogs';

type Params = {
  readonly provider: ProviderId;
};

export const newestModelKeys = ({ provider }: Params): ReadonlyArray<ModelKey> => {
  const newestByLine = new Map<string, CatalogModel>();
  const catalog: ReadonlyArray<CatalogModel> = MODEL_CATALOGS[provider];
  for (const model of catalog) {
    if (model.legacy === true) {
      continue;
    }
    const { group, checkpoint, order } = model.presentation;
    const line = `${group}|${checkpoint ?? ''}`;
    const newest = newestByLine.get(line);
    if (newest === undefined || order > newest.presentation.order) {
      newestByLine.set(line, model);
    }
  }
  return [...newestByLine.values()].map((model) => model.key);
};
