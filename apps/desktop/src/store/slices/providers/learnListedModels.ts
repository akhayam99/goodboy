import {
  catalogModelForId,
  MODEL_CATALOGS,
  providerFlags,
  unknownListedIds,
} from '@goodboy/core/providers';
import type { CatalogModel, ModelKey, ProviderId } from '@goodboy/types';
import { isSameUnavailableModel } from './isSameUnavailableModel';
import type { ListedModels as ListedModelsEntry } from './listedModelsSetting';
import type { ListedModelsWrite } from './listedModelsWriter';
import type { UnavailableModel } from './unavailableModelsSetting';
import type { UnavailableModelsWrite } from './unavailableModelsWriter';

type Params = {
  readonly write: UnavailableModelsWrite;
  readonly writeListed: ListedModelsWrite;
};

type ListedModels = {
  readonly providerId: ProviderId;
  readonly accountId: string;
  readonly plan: string | null;
  readonly listed: ReadonlyArray<string>;
  readonly checkedAt: number;
};

type EntryParams = {
  readonly entry: UnavailableModel;
};

type KeysParams = Pick<ListedModels, 'providerId' | 'listed'>;

const listedKeysOf = ({ providerId, listed }: KeysParams): ReadonlySet<ModelKey> =>
  new Set(
    listed.flatMap((modelId) => {
      const model = catalogModelForId({ provider: providerId, modelId });
      return model === null || model.isRuntime === true ? [] : [model.key];
    }),
  );

type KeptParams = {
  readonly entry: ListedModelsEntry;
  readonly providerId: ProviderId;
};

const isOtherProvider = ({ entry, providerId }: KeptParams): boolean =>
  entry.providerId !== providerId;

export const learnListedModels = ({ write, writeListed }: Params) => {
  return async ({
    providerId,
    accountId,
    plan,
    listed,
    checkedAt,
  }: ListedModels): Promise<void> => {
    const listedKeys = listedKeysOf({ providerId, listed });
    if (accountId === '' || listedKeys.size === 0) {
      return;
    }
    const curated: ReadonlyArray<CatalogModel> = MODEL_CATALOGS[providerId];
    const unlisted = curated
      .filter((model) => model.isRuntime !== true)
      .map((model) => model.key)
      .filter((modelKey) => !listedKeys.has(modelKey));
    const unlistedKeys = new Set(unlisted);
    const isStillRefused = ({ entry }: EntryParams): boolean =>
      entry.source === 'refused' && (entry.plan === null || plan === null || entry.plan === plan);
    const unknown = [...new Set(unknownListedIds({ providerId, listed }))];
    await writeListed({
      change: ({ current }) => {
        const others = current.filter((entry) => isOtherProvider({ entry, providerId }));
        return unknown.length === 0
          ? others
          : [...others, { providerId, accountId, ids: unknown, checkedAt }];
      },
    });
    if (!providerFlags({ id: providerId }).hasAccountModelList) {
      return;
    }
    await write({
      change: ({ current }) => {
        const kept = current.filter(
          (entry) =>
            entry.providerId !== providerId ||
            entry.accountId !== accountId ||
            (entry.source !== 'unlisted' &&
              (!unlistedKeys.has(entry.modelKey) || isStillRefused({ entry }))),
        );
        const learned = unlisted.flatMap((modelKey): ReadonlyArray<UnavailableModel> => {
          const model = { providerId, accountId, modelKey };
          return kept.some((entry) => isSameUnavailableModel({ entry, model }))
            ? []
            : [{ ...model, plan, source: 'unlisted', checkedAt }];
        });
        return [...kept, ...learned];
      },
    });
  };
};
