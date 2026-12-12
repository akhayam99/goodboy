import type { DemoTimeline, TimelineParams } from './directorTypes';
import { resolveTimeline } from './resolveTimeline';
import { storageTimeline } from './storageTimeline';
import { storyDirectionTimeline } from './storyDirectionTimeline';
import { storyPlanTimeline } from './storyPlanTimeline';
import { storyStartTimeline } from './storyStartTimeline';

export const DEMO_TIMELINES: ReadonlyMap<string, (params: TimelineParams) => DemoTimeline | null> =
  new Map([
    ['story-bring', storyStartTimeline],
    ['story-start', storyStartTimeline],
    ['story-direction', storyDirectionTimeline],
    ['story-plan', storyPlanTimeline],
    ['story-review', resolveTimeline],
    ['demo-storage', storageTimeline],
  ]);
