import { lazy } from 'react';

export const LazyVoiceCard = lazy(() =>
  import('.').then((module) => ({ default: module.VoiceCard })),
);
