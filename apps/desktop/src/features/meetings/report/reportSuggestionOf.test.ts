// @vitest-environment happy-dom

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../store/storyHarness')).tauriEventModuleMock(),
);

import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { catalogModelForId, getCapabilities } from '@goodboy/core/providers';
import { aWorkspace } from '@goodboy/types/testing';
import type { ProviderDisplayInfo } from '../../providers/providers';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  type StoryStore,
} from '../../../store/storyHarness';
import { reportSuggestionOf } from './reportSuggestionOf';

const WORKSPACE = aWorkspace({ name: 'Northwind' });

const ANTHROPIC: ProviderDisplayInfo = {
  id: 'anthropic',
  binary: 'anthropic',
  capabilities: getCapabilities({ id: 'anthropic' }),
  connection: 'connected',
  version: null,
  identity: null,
  label: 'anthropic',
  error: null,
  docsUrl: '',
};

let useAppStore: StoryStore;

beforeAll(async () => {
  useAppStore = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  useAppStore.setState({ workspaces: [WORKSPACE], providers: [ANTHROPIC] });
});

describe('reportSuggestionOf', () => {
  it('suggests a model above the cheap tier for a meeting report', () => {
    const suggestion = reportSuggestionOf({ state: useAppStore.getState() });
    const model = catalogModelForId({ provider: suggestion.provider, modelId: suggestion.model });
    expect(suggestion.provider).toBe('anthropic');
    expect(model?.tier).not.toBe('cheap');
  });
});
