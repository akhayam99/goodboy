import type { ComponentType } from 'react';
import { DockPanelsScene } from './DockPanelsScene';

export const U49_DOCK_DRAG_SCENES: Readonly<Record<string, ComponentType>> = {
  'dock-live-pin': () => <DockPanelsScene shape="pin" />,
  'dock-merged-tabs': () => <DockPanelsScene shape="merged" />,
  'dock-pair': () => <DockPanelsScene shape="pair" />,
  'dock-stack': () => <DockPanelsScene shape="stack" />,
  'dock-three': () => <DockPanelsScene shape="three" />,
  'dock-under-page': () => <DockPanelsScene shape="under" />,
};
