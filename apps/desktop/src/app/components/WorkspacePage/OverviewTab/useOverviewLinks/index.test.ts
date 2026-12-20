import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  type StoryStore,
} from '../../../../../store/storyHarness';

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../../../store/storyHarness')).tauriEventModuleMock(),
);
vi.mock('../../../../../shared/lib/db', async () =>
  (await import('../../../../../store/storyHarness')).dbLibModuleMock(),
);
vi.mock('@goodboy/db', async () =>
  (await import('../../../../../store/storyHarness')).dbModuleMock({}),
);

let useAppStore: StoryStore;

beforeAll(async () => {
  useAppStore = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
});

describe('useOverviewLinks', () => {
  it('sends About you to its place on the Workspace page', async () => {
    const { renderHook } = await import('@testing-library/react');
    const { useOverviewLinks } = await import('./index');
    const { result } = renderHook(() => useOverviewLinks());

    result.current.openAboutYou();

    expect(useAppStore.getState().appStudio).toMatchObject({
      kind: 'workspace',
      tab: 'rules',
      section: 'about-you',
    });
  });
});
