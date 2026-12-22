import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { MODEL_CATALOGS } from '@goodboy/core/providers';
import {
  SETTING_HIDDEN_MODELS,
  SETTING_HIDDEN_MODELS_SEEN,
} from '../../../features/settings/settings';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  storySpies,
  type StoryStore,
} from '../../storyHarness';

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

const CATALOG_KEYS = MODEL_CATALOGS.codex.map((model) => model.key);
const LEGACY = MODEL_CATALOGS.codex.find((model) => model.legacy === true);

let useAppStore: StoryStore;

beforeAll(async () => {
  useAppStore = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
});

describe('the saved hidden list at boot', () => {
  it('records the catalog it was saved against and leaves the list alone the first time', async () => {
    const saved = JSON.stringify({ codex: ['gpt-6-luna'] });
    useAppStore.setState({ settings: { [SETTING_HIDDEN_MODELS]: saved } });

    await useAppStore.getState().followHiddenModelsCatalog();

    expect(useAppStore.getState().settings[SETTING_HIDDEN_MODELS]).toBe(saved);
    expect(
      JSON.parse(useAppStore.getState().settings[SETTING_HIDDEN_MODELS_SEEN] ?? 'null'),
    ).toEqual(expect.objectContaining({ codex: CATALOG_KEYS }));
  });

  it('hides a model that ships already legacy and changes nothing on the next boot', async () => {
    expect(LEGACY).toBeDefined();
    const seen = JSON.stringify({
      codex: CATALOG_KEYS.filter((key) => key !== LEGACY?.key),
    });
    useAppStore.setState({
      settings: {
        [SETTING_HIDDEN_MODELS]: JSON.stringify({ codex: [] }),
        [SETTING_HIDDEN_MODELS_SEEN]: seen,
      },
    });

    await useAppStore.getState().followHiddenModelsCatalog();

    const hidden = JSON.parse(useAppStore.getState().settings[SETTING_HIDDEN_MODELS] ?? 'null');
    expect(hidden.codex).toContain(LEGACY?.key);
    storySpies.setSetting.mockClear();

    await useAppStore.getState().followHiddenModelsCatalog();

    expect(storySpies.setSetting).not.toHaveBeenCalled();
  });

  it('writes nothing when the saved list already matches the catalog', async () => {
    useAppStore.setState({
      settings: {
        [SETTING_HIDDEN_MODELS]: JSON.stringify({ codex: [] }),
        [SETTING_HIDDEN_MODELS_SEEN]: JSON.stringify(
          Object.fromEntries(
            Object.entries(MODEL_CATALOGS).map(([provider, models]) => [
              provider,
              models.map((model) => model.key),
            ]),
          ),
        ),
      },
    });

    await useAppStore.getState().followHiddenModelsCatalog();

    expect(storySpies.setSetting).not.toHaveBeenCalled();
  });
});
