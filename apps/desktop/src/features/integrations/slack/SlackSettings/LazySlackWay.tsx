import { lazy } from 'react';

export const LazySlackWay = lazy(() =>
  import('./SlackWay').then((module) => ({ default: module.SlackWay })),
);
