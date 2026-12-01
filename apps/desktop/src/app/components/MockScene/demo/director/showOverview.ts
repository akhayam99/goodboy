import { sessionPlace } from '../../../../../store';
import { STORY_SESSION_ID } from '../../scenes/story/storyWorld';
import type { DirectorStore } from './directorTypes';

type Params = {
  readonly store: DirectorStore;
};

export const showOverview = ({ store }: Params): void => {
  const state = store.getState();
  if (state.currentSessionId !== STORY_SESSION_ID) {
    return;
  }
  state.navigate({ to: sessionPlace({ sessionId: STORY_SESSION_ID }) });
};
