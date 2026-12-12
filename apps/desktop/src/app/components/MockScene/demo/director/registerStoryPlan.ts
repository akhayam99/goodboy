import type { ProviderRunId } from '@goodboy/types';
import { STORY_COMMENT, STORY_PLAN } from '../../scenes/story/storyContent';
import { storyPlanOf, storyPlanStoredOf } from '../../scenes/story/storyPlan';
import { STORY_PLAN_ID, STORY_SESSION_ID } from '../../scenes/story/storyWorld';
import { applyAutoScene } from './applyAutoScene';
import type { CueParams } from './directorTypes';

type Params = CueParams & {
  readonly runId: ProviderRunId;
};

const REPLAY_BLOCK_ORDER = 2003;

export const registerStoryPlan = ({ store, at, runId }: Params): void => {
  store.setState((current) => ({
    sessionPlans: {
      ...current.sessionPlans,
      [STORY_SESSION_ID]: [storyPlanOf({ revision: 1, at })],
    },
    artifactComments: {
      ...current.artifactComments,
      [STORY_SESSION_ID]: [
        {
          id: crypto.randomUUID(),
          sessionId: STORY_SESSION_ID,
          artifactId: STORY_PLAN_ID,
          revision: 1,
          anchor: { kind: 'block', order: REPLAY_BLOCK_ORDER, text: STORY_PLAN.replayParagraph },
          body: STORY_COMMENT,
          status: 'draft',
          sentTurnId: null,
          createdAt: at,
          updatedAt: at,
        },
      ],
    },
    sessionArtifacts: {
      ...current.sessionArtifacts,
      [STORY_SESSION_ID]: [storyPlanStoredOf({ revision: 1, at, runId })],
    },
  }));
  applyAutoScene({ store, state: 'plan', at, implementerRunId: runId, revision: 1 });
};
