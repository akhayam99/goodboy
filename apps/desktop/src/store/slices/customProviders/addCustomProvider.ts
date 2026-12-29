import { checkCustomBaseUrl } from '@goodboy/core/providers';
import { setSetting } from '@goodboy/db';
import { insertCustomProvider } from '@goodboy/db/custom-provider';
import {
  brandId,
  type CustomProvider,
  type CustomProviderId,
  type CustomProviderModel,
  type IsoDateTime,
} from '@goodboy/types';
import { invokeCommand } from '../../../shared/lib/invokeCommand';
import { tauriDatabase } from '../../../shared/lib/db';
import { customSecretKey } from './customSecretKey';
import { applyCustomProviders } from './applyCustomProviders';
import { modelRowsKey } from './modelRowsKey';
import type { GetFn, SetFn } from './types';

type Deps = {
  readonly set: SetFn;
  readonly get: GetFn;
};

export type AddCustomProviderParams = {
  readonly name: string;
  readonly baseUrl: string;
  readonly apiKey: string;
  readonly models: ReadonlyArray<CustomProviderModel>;
};

const NOTHING_ENABLED = 'Pick at least one model.';

export const addCustomProvider =
  ({ set, get }: Deps) =>
  async ({ name, baseUrl, apiKey, models }: AddCustomProviderParams): Promise<CustomProvider> => {
    const checked = checkCustomBaseUrl({ value: baseUrl });
    if (checked.kind === 'invalid') {
      throw new Error(checked.reason);
    }
    const trimmedName = name.trim();
    if (trimmedName === '') {
      throw new Error('Give the provider a name.');
    }
    if (!models.some((model) => model.isEnabled)) {
      throw new Error(NOTHING_ENABLED);
    }
    const provider: CustomProvider = {
      id: brandId<CustomProviderId>({ value: crypto.randomUUID() }),
      name: trimmedName,
      baseUrl: checked.url,
      createdAt: brandId<IsoDateTime>({ value: new Date().toISOString() }),
      models,
    };
    const secretKey = customSecretKey({ id: provider.id });
    await invokeCommand('secret_set', { key: secretKey, value: apiKey.trim() });
    try {
      await setSetting(tauriDatabase, modelRowsKey({ id: provider.id }), 'true');
      await insertCustomProvider({ db: tauriDatabase, provider });
    } catch (error) {
      try {
        await invokeCommand('secret_delete', { key: secretKey });
      } catch {
        throw new Error('the key was saved to the password store but could not be removed again');
      }
      throw error;
    }
    applyCustomProviders({
      set,
      providers: [...get().customProviders, provider],
      olderIds: get().olderCustomProviderIds,
    });
    void get().refreshProviders();
    return provider;
  };
