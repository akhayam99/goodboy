import type { DemoTimeline } from './directorTypes';
import { installStoryAnswer } from './installStoryAnswer';
import { installStoryRun } from './installStoryRun';

export const storyStartTimeline = (): DemoTimeline => ({
  setup: ({ store }) => {
    installStoryAnswer({ store });
    installStoryRun({ store });
  },
  prepare: () => undefined,
  cues: [],
});
