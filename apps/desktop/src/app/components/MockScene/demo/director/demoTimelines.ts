import type { DemoTimeline, TimelineParams } from './directorTypes';
import { resolveTimeline } from './resolveTimeline';
import { storageTimeline } from './storageTimeline';
import { storyRunTimeline } from './storyRunTimeline';
import { storyStartTimeline } from './storyStartTimeline';

export const DEMO_TIMELINES: ReadonlyMap<string, (params: TimelineParams) => DemoTimeline | null> =
  new Map([
    ['story-bring', storyStartTimeline],
    ['story-start', storyStartTimeline],
    ['story-run', storyRunTimeline],
    ['story-review', resolveTimeline],
    ['demo-storage', storageTimeline],
  ]);
