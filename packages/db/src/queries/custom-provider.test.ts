import {
  brandId,
  type CustomProvider,
  type CustomProviderId,
  type IsoDateTime,
} from '@goodboy/types';
import { describe, expect, it } from 'vitest';
import { makeMigratedTestDatabase } from '../test-helpers/test-db';
import {
  deleteCustomProvider,
  insertCustomProvider,
  listCustomProviders,
  replaceCustomProviderModels,
} from './custom-provider';

const gateway: CustomProvider = {
  id: brandId<CustomProviderId>({ value: 'prov-harborline' }),
  name: 'Harborline gateway',
  baseUrl: 'https://llm.harborline.dev/v1',
  createdAt: brandId<IsoDateTime>({ value: '2026-12-05T09:00:00.000Z' }),
  models: [
    {
      id: 'harbor-large',
      label: 'harbor-large',
      isEnabled: true,
      inputPerMtok: 3,
      outputPerMtok: 15,
    },
    {
      id: 'harbor-coder',
      label: 'Coder',
      isEnabled: true,
      inputPerMtok: null,
      outputPerMtok: null,
    },
    {
      id: 'harbor-embed',
      label: 'harbor-embed',
      isEnabled: false,
      inputPerMtok: null,
      outputPerMtok: null,
    },
  ],
};

describe('custom provider queries', () => {
  it('keeps the name, the url, the model order, the prices and the unticked models', async () => {
    const db = await makeMigratedTestDatabase();

    await insertCustomProvider({ db, provider: gateway });

    expect(await listCustomProviders({ db })).toEqual([gateway]);
  });

  it('replaces the models of one provider and leaves the others alone', async () => {
    const db = await makeMigratedTestDatabase();
    const other: CustomProvider = {
      ...gateway,
      id: brandId<CustomProviderId>({ value: 'prov-northwind' }),
      name: 'Northwind',
    };
    await insertCustomProvider({ db, provider: gateway });
    await insertCustomProvider({ db, provider: other });

    await replaceCustomProviderModels({
      db,
      provider: { ...gateway, models: [{ ...gateway.models[0]!, label: 'Large' }] },
    });

    const providers = await listCustomProviders({ db });
    expect(providers.find((provider) => provider.id === gateway.id)?.models).toEqual([
      { ...gateway.models[0], label: 'Large' },
    ]);
    expect(providers.find((provider) => provider.id === other.id)?.models).toHaveLength(3);
  });

  it('deletes a provider with its models', async () => {
    const db = await makeMigratedTestDatabase();
    await insertCustomProvider({ db, provider: gateway });

    await deleteCustomProvider({ db, id: gateway.id });

    expect(await listCustomProviders({ db })).toEqual([]);
    expect(await db.select('SELECT * FROM custom_provider_models')).toEqual([]);
  });
});
