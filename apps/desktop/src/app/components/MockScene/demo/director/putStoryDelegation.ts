import type { AutoDelegation } from '@goodboy/db';
import { STORY_SESSION_ID } from '../../scenes/story/storySessionId';
import { storyBudgetOf } from '../../scenes/story/storyBudgetOf';
import type { DirectorStore } from './directorTypes';
import { patchAutoView } from './patchAutoView';

type Params = {
  readonly store: DirectorStore;
  readonly delegation: AutoDelegation;
};

export const putStoryDelegation = ({ store, delegation }: Params): void =>
  patchAutoView({
    store,
    sessionId: STORY_SESSION_ID,
    patch: ({ view }) => {
      const delegations = view.delegations.some(({ id }) => id === delegation.id)
        ? view.delegations.map((entry) => (entry.id === delegation.id ? delegation : entry))
        : [...view.delegations, delegation];
      return { ...view, delegations, budget: storyBudgetOf({ delegations }) };
    },
  });
