import type { DemoTimeline } from './directorTypes';
import { installStoryFlow } from './installStoryFlow';

export const storyRunTimeline = (): DemoTimeline => ({
  setup: installStoryFlow,
  prepare: () => undefined,
  cues: [],
});
