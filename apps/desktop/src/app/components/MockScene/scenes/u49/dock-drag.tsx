import type { ComponentType } from 'react';
import { DockPanelsScene } from './DockPanelsScene';

export const U49_DOCK_DRAG_SCENES: Readonly<Record<string, ComponentType>> = {
  'dock-merged-tabs': () => <DockPanelsScene shape="merged" />,
};
