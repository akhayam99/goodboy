import { STORY_CHANGE } from '../../scenes/story/storyContent';
import { STORY_ROOT_ID } from '../../scenes/story/storyWorld';
import type { DemoCue } from './directorTypes';

const READ_MS = 1300;
const STEP_MS = 32;
const LETTERS = 4;

export const storyDraftCues = (): ReadonlyArray<DemoCue> =>
  Array.from({ length: Math.ceil(STORY_CHANGE.length / LETTERS) }, (_, index) => ({
    atMs: READ_MS + index * STEP_MS,
    apply: ({ store }) =>
      store.getState().setAgentDraft(STORY_ROOT_ID, STORY_CHANGE.slice(0, (index + 1) * LETTERS)),
  }));
