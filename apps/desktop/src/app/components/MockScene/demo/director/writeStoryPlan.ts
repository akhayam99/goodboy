import type { IsoDateTime, ProviderRunId } from '@goodboy/types';
import { STORY_CAST } from '../../scenes/story/storyCast';
import {
  storyPlanOf,
  storyPlanStoredOf,
  type StoryPlanRevision,
} from '../../scenes/story/storyPlan';
import { storyPlanRowOf } from '../../scenes/story/storyPlanRowOf';
import { STORY_SESSION_ID } from '../../scenes/story/storySessionId';
import type { DirectorStore } from './directorTypes';
import { patchAutoView } from './patchAutoView';

type Params = {
  readonly store: DirectorStore;
  readonly at: IsoDateTime;
  readonly revision: StoryPlanRevision;
  readonly runId: ProviderRunId;
};

export const writeStoryPlan = ({ store, at, revision, runId }: Params): void => {
  store.setState((current) => ({
    sessionPlans: {
      ...current.sessionPlans,
      [STORY_SESSION_ID]: [storyPlanOf({ revision, at })],
    },
    sessionArtifacts: {
      ...current.sessionArtifacts,
      [STORY_SESSION_ID]: [storyPlanStoredOf({ revision, at, runId })],
    },
  }));
  patchAutoView({
    store,
    sessionId: STORY_SESSION_ID,
    patch: ({ view }) => {
      const planner = view.delegations.find(
        (entry) => entry.childAgentId === STORY_CAST.planner.id && entry.reviseOf === null,
      );
      return planner === undefined
        ? view
        : {
            ...view,
            sentChange: null,
            artifacts: [
              storyPlanRowOf({
                revision,
                treeId: view.tree.id,
                state: 'needs_approval',
                plannerId: planner.id,
                writtenAt: Date.parse(at),
              }),
            ],
          };
    },
  });
};
