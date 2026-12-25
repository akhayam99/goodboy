import { lazy } from 'react';

export const LazyCardKeys = lazy(() =>
  import('./CardKeys').then((module) => ({ default: module.CardKeys })),
);
