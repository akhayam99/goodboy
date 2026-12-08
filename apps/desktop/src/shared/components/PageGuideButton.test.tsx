// @vitest-environment happy-dom

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../store/storyHarness')).tauriEventModuleMock(),
);

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  type StoryStore,
} from '../../store/storyHarness';
import {
  clearGuideChapter,
  peekGuideChapter,
} from '../../features/settings/components/GuideStudio/guideChapterRequest';
import { PageGuideButton } from './PageGuideButton';

let useAppStore: StoryStore;

beforeAll(async () => {
  useAppStore = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  clearGuideChapter();
});

afterEach(cleanup);

describe('the page guide button', () => {
  it('names its page and opens the chapter about it', () => {
    render(<PageGuideButton place="inbox" />);

    fireEvent.click(screen.getByRole('button', { name: 'About Tasks' }));

    expect(peekGuideChapter()).toBe('tasks');
    expect(useAppStore.getState().appStudio).toEqual({ kind: 'guide' });
  });
});
