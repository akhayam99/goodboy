import { lazy } from 'react';

export const LazyMailDockTask = lazy(() =>
  import('./MailDockTask').then((module) => ({ default: module.MailDockTask })),
);
