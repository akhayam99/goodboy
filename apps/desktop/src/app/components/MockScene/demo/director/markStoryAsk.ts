import type { IsoDateTime } from '@goodboy/types';
import { STORY_SESSION_ID } from '../../scenes/story/storySessionId';
import type { DirectorStore } from './directorTypes';
import { patchAutoView } from './patchAutoView';

type Params = {
  readonly store: DirectorStore;
  readonly at: IsoDateTime;
};

export const markStoryAsk = ({ store, at }: Params): void =>
  patchAutoView({
    store,
    sessionId: STORY_SESSION_ID,
    patch: ({ view }) => ({ ...view, askTimes: [...(view.askTimes ?? []), Date.parse(at)] }),
  });
