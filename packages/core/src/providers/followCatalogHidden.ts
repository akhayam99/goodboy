import type { CatalogModel, ModelKey, ProviderId } from '@goodboy/types';
import { MODEL_CATALOGS } from './catalogs';
import { latestInGroup } from './latestInGroup';
import type { HiddenModels } from './modelVisibility';

type Params = {
  readonly hidden: HiddenModels;
  readonly seen: HiddenModels | null;
  readonly keep: HiddenModels;
};

export type FollowedCatalog = {
  readonly hidden: HiddenModels;
  readonly seen: HiddenModels;
};

type ProviderParams = {
  readonly provider: ProviderId;
  readonly previous: ReadonlyArray<ModelKey>;
};

const PROVIDERS = Object.keys(MODEL_CATALOGS).filter(
  (id): id is ProviderId => id in MODEL_CATALOGS,
);

const supersededKeys = ({ provider, previous }: ProviderParams): ReadonlyArray<ModelKey> => {
  const catalog: ReadonlyArray<CatalogModel> = MODEL_CATALOGS[provider];
  const added = catalog.filter((model) => !previous.includes(model.key));
  const alreadyLegacy = added.filter((model) => model.legacy === true).map((model) => model.key);
  const lines = new Map<string, { readonly group: string; readonly checkpoint?: string }>();
  for (const model of added) {
    const { group, checkpoint } = model.presentation;
    lines.set(`${group}|${checkpoint ?? ''}`, { group, ...(checkpoint != null && { checkpoint }) });
  }
  const replaced = [...lines.values()].flatMap((line) => {
    const ranked = latestInGroup({ provider, ...line });
    const newest = ranked[0];
    const before = ranked.find((model) => previous.includes(model.key));
    const isNewest = newest !== undefined && !previous.includes(newest.key);
    return isNewest && before !== undefined ? [before.key] : [];
  });
  return [...alreadyLegacy, ...replaced];
};

export const followCatalogHidden = ({ hidden, seen, keep }: Params): FollowedCatalog => {
  const nextHidden: Partial<Record<ProviderId, ReadonlyArray<ModelKey>>> = { ...hidden };
  const nextSeen: Partial<Record<ProviderId, ReadonlyArray<ModelKey>>> = {};
  for (const provider of PROVIDERS) {
    nextSeen[provider] = MODEL_CATALOGS[provider].map((model) => model.key);
    const previous = seen?.[provider];
    if (previous === undefined) {
      continue;
    }
    const hide = supersededKeys({ provider, previous }).filter(
      (key) => !(keep[provider] ?? []).includes(key),
    );
    if (hide.length > 0) {
      nextHidden[provider] = [...new Set([...(hidden[provider] ?? []), ...hide])];
    }
  }
  return { hidden: nextHidden, seen: nextSeen };
};
