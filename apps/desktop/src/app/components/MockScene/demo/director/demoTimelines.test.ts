// @vitest-environment happy-dom

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../../../store/storyHarness')).tauriEventModuleMock(),
);

import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  type StoryStore,
} from '../../../../../store/storyHarness';
import { DEMO_CHAPTERS } from '../demoChapters';
import { DEMO_TIMELINES } from './demoTimelines';

let store: StoryStore;

beforeAll(async () => {
  store = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
});

describe('the demo timelines', () => {
  it('give every scene a chapter can open or carry on in a timeline of its own', () => {
    const scenes = DEMO_CHAPTERS.flatMap((chapter) => chapter.beats.map((beat) => beat.scene));
    expect(scenes.length).toBeGreaterThan(0);
    for (const scene of scenes) {
      expect(DEMO_TIMELINES.has(scene), scene).toBe(true);
    }
  });

  it('install a setup on every one of those scenes, so no carried frame keeps the generic backends', () => {
    for (const chapter of DEMO_CHAPTERS) {
      for (const beat of chapter.beats) {
        const timeline = DEMO_TIMELINES.get(beat.scene)?.({ state: store.getState() });
        expect(timeline?.setup, beat.scene).toBeDefined();
      }
    }
  });
});
