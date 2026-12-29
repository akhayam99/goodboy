import { replaceCustomProviderModels } from '@goodboy/db/custom-provider';
import type { CustomProviderId, CustomProviderModel } from '@goodboy/types';
import { tauriDatabase } from '../../../shared/lib/db';
import { applyCustomProviders } from './applyCustomProviders';
import type { GetFn, SetFn } from './types';

type Deps = {
  readonly set: SetFn;
  readonly get: GetFn;
};

type Params = {
  readonly id: CustomProviderId;
  readonly models: ReadonlyArray<CustomProviderModel>;
};

export const updateCustomProviderModels =
  ({ set, get }: Deps) =>
  async ({ id, models }: Params): Promise<void> => {
    const current = get().customProviders.find((provider) => provider.id === id);
    if (current === undefined) {
      throw new Error('That provider was removed.');
    }
    if (!models.some((model) => model.isEnabled)) {
      throw new Error('Pick at least one model.');
    }
    const next = { ...current, models };
    await replaceCustomProviderModels({ db: tauriDatabase, provider: next });
    applyCustomProviders({
      set,
      providers: get().customProviders.map((provider) => (provider.id === id ? next : provider)),
      olderIds: get().olderCustomProviderIds,
    });
  };
