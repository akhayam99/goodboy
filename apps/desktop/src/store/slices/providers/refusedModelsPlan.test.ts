import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { MODEL_CATALOGS } from '@goodboy/core/providers';
import type {
  ProviderDisplayInfo,
  ProviderStatus,
  ProviderStatuses,
} from '../../../features/providers/providers';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  type StoryStore,
} from '../../storyHarness';
import { refusedFallbackModel } from '../turn/refusal/refusedFallbackModel';
import { applyProviderProbe } from './applyProviderProbe';

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../storyHarness')).tauriEventModuleMock(),
);
vi.mock('../../../shared/lib/db', async () =>
  (await import('../../storyHarness')).dbLibModuleMock(),
);
vi.mock('@goodboy/db', async () => (await import('../../storyHarness')).dbModuleMock());

const ACCOUNT = 'dev@northwind.test';
const NOW = Date.UTC(2026, 11, 21, 9, 0, 0);

const codex: ProviderDisplayInfo = {
  id: 'codex',
  label: 'Codex',
  binary: 'codex',
  connection: 'connected',
  version: '0.177.3',
  identity: ACCOUNT,
  error: null,
  docsUrl: '',
  capabilities: { models: [] },
};

const statusOf = ({ id }: { readonly id: string }): ProviderStatus => ({
  id,
  binary: id,
  available: true,
  version: '1.0.0',
  error: null,
});

const STATUSES: ProviderStatuses = {
  anthropic: statusOf({ id: 'anthropic' }),
  cursor: statusOf({ id: 'cursor' }),
  codex: statusOf({ id: 'codex' }),
  gemini: statusOf({ id: 'gemini' }),
  copilot: statusOf({ id: 'copilot' }),
  opencode: statusOf({ id: 'opencode' }),
  openrouter: statusOf({ id: 'openrouter' }),
  moonshot: statusOf({ id: 'moonshot' }),
  custom: statusOf({ id: 'custom' }),
  acp: statusOf({ id: 'acp' }),
};

let useAppStore: StoryStore;

beforeAll(async () => {
  useAppStore = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  useAppStore.setState({
    providers: [codex],
    authResults: { codex: { state: 'connected', identity: ACCOUNT, plan: 'free' } },
    unavailableModels: [],
  });
});

const blockFree = async () => {
  await useAppStore.getState().learnAccountModelsUnavailable({
    providerId: 'codex',
    accountId: ACCOUNT,
    modelKey: 'gpt-6.2-sol',
    plan: 'Free',
    checkedAt: NOW,
  });
};

describe('a Codex account that cannot run the costlier models', () => {
  it('moves a blocked pin to the cheap model, never to another refused sibling', async () => {
    await blockFree();

    const model = refusedFallbackModel({
      state: useAppStore.getState(),
      provider: 'codex',
      key: 'gpt-6.2-sol',
      isThinkerWanted: false,
    });

    expect(MODEL_CATALOGS.codex.find((entry) => entry.key === model)?.tier).toBe('cheap');
  });

  it('leaves a model that can run alone', async () => {
    await blockFree();

    expect(
      refusedFallbackModel({
        state: useAppStore.getState(),
        provider: 'codex',
        key: 'gpt-6-luna',
        isThinkerWanted: false,
      }),
    ).toBeNull();
  });

  it('clears the entries when the plan changes', async () => {
    await blockFree();
    expect(useAppStore.getState().unavailableModels.length).toBeGreaterThan(0);

    applyProviderProbe({
      set: useAppStore.setState,
      get: useAppStore.getState,
      seq: Number.MAX_SAFE_INTEGER,
      statuses: STATUSES,
      authResults: { codex: { state: 'connected', identity: ACCOUNT, plan: 'plus' } },
      only: ['codex'],
    });

    await vi.waitFor(() => expect(useAppStore.getState().unavailableModels).toEqual([]));
  });
});
