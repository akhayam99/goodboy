import { lazy } from 'react';

export const LazyTeamTaskSheet = lazy(() =>
  import('./TeamTaskSheet').then((module) => ({ default: module.TeamTaskSheet })),
);
