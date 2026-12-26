import { agentPlace } from '../../../../../store';
import { STORY_SESSION_ID } from '../../scenes/story/storySessionId';
import { STORY_ROOT_ID } from '../../scenes/story/storyWorld';
import type { DirectorStore } from './directorTypes';

type Params = {
  readonly store: DirectorStore;
};

export const showStoryRun = ({ store }: Params): void => {
  const state = store.getState();
  if (
    state.currentSessionId !== STORY_SESSION_ID ||
    state.selectedAgentId[STORY_SESSION_ID] === STORY_ROOT_ID
  ) {
    return;
  }
  state.navigate({ to: agentPlace({ sessionId: STORY_SESSION_ID, agentId: STORY_ROOT_ID }) });
};
