import { beforeAll, beforeEach, describe, expect, it } from 'vitest';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  type StoryStore,
} from '../../../../store/storyHarness';
import { SETTING_PROFILE_NAME } from '../../../../features/settings/settings';
import { SCENE_PROFILE_NAME, nameSceneProfile } from './nameSceneProfile';

let store: StoryStore;

beforeAll(async () => {
  store = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  nameSceneProfile();
});

describe('nameSceneProfile', () => {
  it('gives every scene a mock name under the avatar, even after a scene replaces the settings', () => {
    expect(store.getState().settings[SETTING_PROFILE_NAME]).toBe(SCENE_PROFILE_NAME);

    store.setState({ settings: {} });
    expect(store.getState().settings[SETTING_PROFILE_NAME]).toBe(SCENE_PROFILE_NAME);
  });

  it('keeps a name the scene or the visitor set', () => {
    store.setState({ settings: { [SETTING_PROFILE_NAME]: 'Sam Ortiz' } });
    expect(store.getState().settings[SETTING_PROFILE_NAME]).toBe('Sam Ortiz');
  });
});
