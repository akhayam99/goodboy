import type { ComponentType } from 'react';
import { GridLiveScene } from './GridLiveScene';
import { GridPlacesScene } from './GridPlacesScene';

export const GRID_LIVE_SCENES = {
  'grid-live': GridLiveScene,
  'grid-places': GridPlacesScene,
} satisfies Readonly<Record<string, ComponentType>>;
