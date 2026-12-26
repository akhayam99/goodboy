import type { AutoPhase } from '@goodboy/db';
import { STORY_SESSION_ID } from '../../scenes/story/storySessionId';
import type { DirectorStore } from './directorTypes';
import { patchAutoView } from './patchAutoView';

type Params = {
  readonly store: DirectorStore;
  readonly phase: AutoPhase;
};

export const patchStoryPhase = ({ store, phase }: Params): void =>
  patchAutoView({
    store,
    sessionId: STORY_SESSION_ID,
    patch: ({ view }) => ({ ...view, tree: { ...view.tree, phase } }),
  });
