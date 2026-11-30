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
import { PlaceMeaning } from '../../shared/components/PlaceMeaning';
import { RAIL_ORDER } from '../../shared/navigation/destinations';
import { placeMeaning } from '../../shared/navigation/placeMeaning';
import { PLACE_CHAPTERS } from './components/GuideStudio/placeChapters';
import { clearGuideChapter, peekGuideChapter } from './components/GuideStudio/guideChapterRequest';
import { openPlaceChapter } from './openPlaceChapter';

let useAppStore: StoryStore;

beforeAll(async () => {
  useAppStore = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  clearGuideChapter();
});

afterEach(cleanup);

describe('every place says what it is for and opens its Guide chapter', () => {
  it.each(RAIL_ORDER)('%s opens the chapter about itself', (place) => {
    openPlaceChapter({ place });

    const chapter = PLACE_CHAPTERS.find((entry) => entry.id === peekGuideChapter());
    expect(chapter?.place).toBe(place);
    expect(useAppStore.getState().appStudio).toEqual({ kind: 'guide' });
  });

  it.each(RAIL_ORDER)('%s shows its meaning with a door to the Guide', (place) => {
    render(<PlaceMeaning place={place} onOpenGuide={openPlaceChapter} />);

    screen.getByText(placeMeaning({ id: place }));
    fireEvent.click(screen.getByRole('button', { name: 'Read the guide' }));

    expect(PLACE_CHAPTERS.find((entry) => entry.id === peekGuideChapter())?.place).toBe(place);
  });
});
