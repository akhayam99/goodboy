// @vitest-environment happy-dom
vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../storyHarness')).tauriEventModuleMock(),
);
vi.mock('../../../shared/lib/db', async () =>
  (await import('../../storyHarness')).sqliteDbLibModuleMock(),
);

import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  MODEL_CATALOGS,
  customRunOf,
  isModelHidden,
  setCustomProviders,
} from '@goodboy/core/providers';
import { insertCustomProvider, listCustomProviders } from '@goodboy/db/custom-provider';
import {
  brandId,
  type CustomProvider,
  type CustomProviderId,
  type CustomProviderModel,
  type IsoDateTime,
} from '@goodboy/types';
import {
  importStore,
  injectDbFault,
  openStorySqlite,
  resetStoryStore,
  storySqlite,
  stubStoryInvoke,
  STORE_IMPORT_TIMEOUT_MS,
  type StoryStore,
} from '../../storyHarness';
import { selectHiddenModels } from '../settings/selectHiddenModels';

type Call = { readonly command: string; readonly args: Record<string, unknown> };

const calls: Array<Call> = [];
let shouldFailSecretDelete = false;

const MODELS: ReadonlyArray<CustomProviderModel> = [
  {
    id: 'harbor-large',
    label: 'harbor-large',
    isEnabled: true,
    inputPerMtok: 3,
    outputPerMtok: 15,
  },
  { id: 'harbor-coder', label: 'Coder', isEnabled: true, inputPerMtok: null, outputPerMtok: null },
  {
    id: 'harbor-embed',
    label: 'harbor-embed',
    isEnabled: false,
    inputPerMtok: null,
    outputPerMtok: null,
  },
];

const FAKE_KEY = 'hb-test-key-0000';

let useAppStore: StoryStore;

beforeAll(async () => {
  useAppStore = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  await openStorySqlite();
  calls.length = 0;
  shouldFailSecretDelete = false;
  stubStoryInvoke({
    secret_set: (args: Record<string, unknown>) => {
      calls.push({ command: 'secret_set', args });
      return null;
    },
    secret_delete: (args: Record<string, unknown>) => {
      calls.push({ command: 'secret_delete', args });
      if (shouldFailSecretDelete) {
        throw new Error('keychain locked');
      }
      return null;
    },
  });
  useAppStore.setState({ refreshProviders: vi.fn(async () => undefined) });
  await useAppStore.getState().loadCustomProviders();
});

const add = () =>
  useAppStore.getState().addCustomProvider({
    name: 'Harborline gateway',
    baseUrl: 'https://llm.harborline.dev/v1/',
    apiKey: FAKE_KEY,
    models: MODELS,
  });

describe('custom providers in the real store', () => {
  it('saves the key to the keychain, the rest to the database, and opens the catalog', async () => {
    const provider = await add();

    const secret = calls.find((call) => call.command === 'secret_set');
    expect(secret?.args).toEqual({ key: `provider_credential.${provider.id}`, value: FAKE_KEY });
    const stored = await listCustomProviders({ db: storySqlite() });
    expect(stored).toHaveLength(1);
    expect(stored[0]?.baseUrl).toBe('https://llm.harborline.dev/v1');
    expect(JSON.stringify(stored)).not.toContain(FAKE_KEY);
    expect(useAppStore.getState().customProviders).toHaveLength(1);
    expect(MODEL_CATALOGS.custom.map((model) => model.label)).toEqual(['harbor-large', 'Coder']);
    expect(customRunOf({ model: MODEL_CATALOGS.custom[0]?.key ?? '' })?.baseUrl).toBe(
      'https://llm.harborline.dev/v1',
    );
  });

  it('refuses a plain http address before anything is saved', async () => {
    await expect(
      useAppStore.getState().addCustomProvider({
        name: 'Harborline gateway',
        baseUrl: 'http://llm.harborline.dev/v1',
        apiKey: FAKE_KEY,
        models: MODELS,
      }),
    ).rejects.toThrow('Use https, or http on localhost only.');

    expect(calls).toEqual([]);
    expect(useAppStore.getState().customProviders).toEqual([]);
  });

  it('takes the key back out of the keychain when the database write fails', async () => {
    injectDbFault({ match: /INSERT INTO custom_providers/, message: 'disk full' });

    await expect(add()).rejects.toThrow('disk full');

    expect(calls.map((call) => call.command)).toEqual(['secret_set', 'secret_delete']);
    expect(useAppStore.getState().customProviders).toEqual([]);
    expect(MODEL_CATALOGS.custom).toEqual([]);
  });

  it('keeps the old state and names the failure when the keychain cannot be cleaned', async () => {
    injectDbFault({ match: /INSERT INTO custom_providers/, message: 'disk full' });
    shouldFailSecretDelete = true;

    await expect(add()).rejects.toThrow(
      'the key was saved to the password store but could not be removed again',
    );

    expect(useAppStore.getState().customProviders).toEqual([]);
  });

  it('unticks and prices a model, then removes the provider with its key', async () => {
    const provider = await add();

    await useAppStore.getState().updateCustomProviderModels({
      id: provider.id,
      models: [
        { ...MODELS[0]!, isEnabled: false },
        { ...MODELS[1]!, inputPerMtok: 1, outputPerMtok: 2 },
      ],
    });
    expect(MODEL_CATALOGS.custom.map((model) => model.label)).toEqual(['Coder']);
    expect(MODEL_CATALOGS.custom[0]?.price).toEqual({ inputPerMtok: 1, outputPerMtok: 2 });

    await useAppStore.getState().removeCustomProvider({ id: provider.id });

    expect(calls.at(-1)).toEqual({
      command: 'secret_delete',
      args: { key: `provider_credential.${provider.id}` },
    });
    expect(await listCustomProviders({ db: storySqlite() })).toEqual([]);
    expect(MODEL_CATALOGS.custom).toEqual([]);
  });

  it('refuses to leave a provider with no model picked', async () => {
    const provider = await add();

    await expect(
      useAppStore.getState().updateCustomProviderModels({
        id: provider.id,
        models: MODELS.map((model) => ({ ...model, isEnabled: false })),
      }),
    ).rejects.toThrow('Pick at least one model.');

    expect(MODEL_CATALOGS.custom).toHaveLength(2);
  });
});

const SAVED: CustomProvider = {
  id: brandId<CustomProviderId>({ value: 'prov-harborline' }),
  name: 'Harborline gateway',
  baseUrl: 'https://llm.harborline.dev/v1',
  createdAt: brandId<IsoDateTime>({ value: '2026-12-05T09:00:00.000Z' }),
  models: MODELS.map((model) => ({ ...model, isEnabled: true })),
};

const labelsOn = (): ReadonlyArray<string> => {
  const hidden = selectHiddenModels({ state: useAppStore.getState() });
  return MODEL_CATALOGS.custom
    .filter((model) => !isModelHidden({ provider: 'custom', hidden, key: model.key }))
    .map((model) => model.label);
};

const startOnSavedData = async (): Promise<void> => {
  await openStorySqlite();
  await insertCustomProvider({ db: storySqlite(), provider: SAVED });
  await useAppStore.getState().loadCustomProviders();
};

describe('a provider saved before each model had its own row', () => {
  it('keeps the same model on, and the others off, after the update', async () => {
    await startOnSavedData();

    expect(MODEL_CATALOGS.custom).toHaveLength(3);
    expect(labelsOn()).toEqual(['harbor-embed']);
  });

  it('has every picked model on for a provider added later, also after a new start', async () => {
    await startOnSavedData();
    await add();
    expect(labelsOn()).toEqual(['harbor-embed', 'harbor-large', 'Coder']);

    setCustomProviders({ providers: [] });
    await useAppStore.getState().loadCustomProviders();

    expect(labelsOn()).toEqual(['harbor-embed', 'harbor-large', 'Coder']);
  });

  it('adds nothing when the mark of a new provider cannot be written', async () => {
    await startOnSavedData();
    injectDbFault({ match: /INSERT INTO settings/, message: 'disk full' });

    await expect(add()).rejects.toThrow('disk full');

    expect(calls.map((call) => call.command)).toEqual(['secret_set', 'secret_delete']);
    expect(await listCustomProviders({ db: storySqlite() })).toHaveLength(1);
    expect(labelsOn()).toEqual(['harbor-embed']);
  });

  it('keeps the old rule for a provider an older build added in between', async () => {
    await openStorySqlite();
    await useAppStore.getState().loadCustomProviders();
    await insertCustomProvider({ db: storySqlite(), provider: SAVED });

    await useAppStore.getState().loadCustomProviders();

    expect(labelsOn()).toEqual(['harbor-embed']);
  });

  it('turns on the last picked model, as before, when its models are edited', async () => {
    await startOnSavedData();

    await useAppStore.getState().updateCustomProviderModels({ id: SAVED.id, models: MODELS });

    expect(labelsOn()).toEqual(['Coder']);
  });
});
