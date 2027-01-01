import type { ComponentType } from 'react';
import { GridLiveScene } from './GridLiveScene';

export const GRID_LIVE_SCENES = {
  'grid-live': GridLiveScene,
} satisfies Readonly<Record<string, ComponentType>>;
