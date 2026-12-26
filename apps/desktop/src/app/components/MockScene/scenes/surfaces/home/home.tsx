import type { ComponentType } from 'react';
import { HomePlaceScene } from './HomePlaceScene';

const BUSY_LAYOUT = JSON.stringify({
  v: 1,
  widgets: [
    { id: 'sessionsToFinish', size: 'L' },
    { id: 'needsYou', size: 'M' },
    { id: 'nextUp', size: 'M' },
    { id: 'tasksInbox', size: 'L' },
    { id: 'mergedThisWeek', size: 'M' },
    { id: 'spaceUsed', size: 'S' },
  ],
});

const NEXT_UP_LAYOUT = JSON.stringify({
  v: 1,
  widgets: [
    { id: 'nextUp', size: 'M' },
    { id: 'needsYou', size: 'M' },
    { id: 'sessionsToFinish', size: 'L' },
    { id: 'tasksInbox', size: 'L' },
  ],
});

const EVERY_LAYOUT = JSON.stringify({
  v: 1,
  widgets: [
    'needsYou',
    'nextUp',
    'spend',
    'sessionsToFinish',
    'tasksInbox',
    'transcriptsToFinish',
    'spaceUsed',
    'branchesToClean',
    'runningNow',
    'providerLimits',
    'mergedThisWeek',
    'longRunning',
  ].map((id) => ({ id, size: 'M' })),
});

export const HOME_PLACE_SCENES = {
  'home-place': () => <HomePlaceScene theme="dark" />,
  'home-place-light': () => <HomePlaceScene theme="light" />,
  'home-busy': () => <HomePlaceScene theme="dark" layout={BUSY_LAYOUT} />,
  'home-busy-light': () => <HomePlaceScene theme="light" layout={BUSY_LAYOUT} />,
  'home-every-card': () => (
    <HomePlaceScene theme="dark" layout={EVERY_LAYOUT} isCalendarConnected />
  ),
  'home-next-up': () => <HomePlaceScene theme="dark" layout={NEXT_UP_LAYOUT} isCalendarConnected />,
  'home-next-up-light': () => (
    <HomePlaceScene theme="light" layout={NEXT_UP_LAYOUT} isCalendarConnected />
  ),
} satisfies Readonly<Record<string, ComponentType>>;
