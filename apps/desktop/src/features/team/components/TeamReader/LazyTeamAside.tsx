import { lazy } from 'react';

export const LazyTeamAside = lazy(() =>
  import('./TeamAside').then((module) => ({ default: module.TeamAside })),
);
