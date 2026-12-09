import type { CatalogModel, ModelKey, ProviderId } from '@goodboy/types';
import { MODEL_CATALOGS } from '../catalogs';
import { latestInGroup } from '../latestInGroup';

type Params = {
  readonly provider: ProviderId;
};

export const newestModelKeys = ({ provider }: Params): ReadonlyArray<ModelKey> => {
  const lines = new Map<string, { readonly group: string; readonly checkpoint?: string }>();
  const catalog: ReadonlyArray<CatalogModel> = MODEL_CATALOGS[provider];
  for (const model of catalog) {
    const { group, checkpoint } = model.presentation;
    lines.set(`${group}|${checkpoint ?? ''}`, { group, ...(checkpoint != null && { checkpoint }) });
  }
  return [...lines.values()].flatMap((line) => {
    const newest = latestInGroup({ provider, ...line })[0];
    return newest === undefined ? [] : [newest.key];
  });
};
