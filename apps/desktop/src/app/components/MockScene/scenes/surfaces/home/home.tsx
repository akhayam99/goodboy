import type { ComponentType } from 'react';
import { HomePlaceScene } from './HomePlaceScene';

const BUSY_LAYOUT = JSON.stringify({
  v: 1,
  widgets: [
    { id: 'sessionsToFinish', size: 'L' },
    { id: 'needsYou', size: 'M' },
    { id: 'runningNow', size: 'S' },
    { id: 'providerLimits', size: 'M' },
    { id: 'spend', size: 'S' },
    { id: 'tasksInbox', size: 'S' },
    { id: 'mergedThisWeek', size: 'M' },
    { id: 'workflowRules', size: 'S' },
  ],
});

const NEXT_UP_LAYOUT = JSON.stringify({
  v: 1,
  widgets: [
    { id: 'nextUp', size: 'M' },
    { id: 'needsYou', size: 'M' },
    { id: 'sessionsToFinish', size: 'L' },
    { id: 'runningNow', size: 'S' },
    { id: 'providerLimits', size: 'M' },
    { id: 'tasksInbox', size: 'S' },
  ],
});

export const HOME_PLACE_SCENES = {
  'home-place': () => <HomePlaceScene theme="dark" />,
  'home-place-light': () => <HomePlaceScene theme="light" />,
  'home-busy': () => <HomePlaceScene theme="dark" layout={BUSY_LAYOUT} />,
  'home-busy-light': () => <HomePlaceScene theme="light" layout={BUSY_LAYOUT} />,
  'home-next-up': () => <HomePlaceScene theme="dark" layout={NEXT_UP_LAYOUT} isCalendarConnected />,
  'home-next-up-light': () => (
    <HomePlaceScene theme="light" layout={NEXT_UP_LAYOUT} isCalendarConnected />
  ),
} satisfies Readonly<Record<string, ComponentType>>;
