import type { DemoTimeline } from './directorTypes';
import { installStoryAnswer } from './installStoryAnswer';
import { installStoryPlan } from './installStoryPlan';

export const storyStartTimeline = (): DemoTimeline => ({
  setup: ({ store }) => {
    installStoryAnswer({ store });
    installStoryPlan({ store });
  },
  prepare: () => undefined,
  cues: [],
});
