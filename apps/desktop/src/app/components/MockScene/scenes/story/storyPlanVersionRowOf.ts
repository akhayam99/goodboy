import { AUTO_PLAN_ID } from '../u24/autoSceneSeed';
import { STORY_PLAN } from './storyContent';
import { storyPlanBodyOf, storyPlanStepsOf, type StoryPlanRevision } from './storyPlan';

type Params = {
  readonly revision: StoryPlanRevision;
};

export const storyPlanVersionRowOf = ({ revision }: Params) => ({
  artifact_id: AUTO_PLAN_ID,
  revision,
  title: STORY_PLAN.title,
  source_text: storyPlanBodyOf({ revision }),
  metadata_json: JSON.stringify({ clusters: storyPlanStepsOf({ revision }) }),
  author: 'agent',
  ask: null,
  pinned_json: null,
  summary_json: null,
  created_at: 0,
});
