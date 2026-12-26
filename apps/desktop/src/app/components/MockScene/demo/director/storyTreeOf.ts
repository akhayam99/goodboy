import { STORY_SESSION_ID } from '../../scenes/story/storySessionId';
import type { AutoTreeView } from '../../../../../store/slices/auto-view/state';
import type { DirectorStore } from './directorTypes';

type Params = {
  readonly store: DirectorStore;
};

export const storyTreeOf = ({ store }: Params): AutoTreeView | null =>
  store.getState().autoTreeViews[STORY_SESSION_ID]?.[0] ?? null;
