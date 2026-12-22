import type { ComponentType } from 'react';
import { DockLiveLanded } from './DockLiveLanded';
import { DockPanelsScene } from './DockPanelsScene';

const TERMINAL = '[data-dock-pane="terminal"]';

export const U49_DOCK_DRAG_SCENES: Readonly<Record<string, ComponentType>> = {
  'dock-live-maximize': () => <DockPanelsScene shape="maximized" />,
  'dock-live-pin': () => <DockPanelsScene shape="pin" />,
  'dock-merged-tabs': () => <DockPanelsScene shape="merged" />,
  'dock-pair': () => <DockPanelsScene shape="pair" />,
  'dock-pair-live': () => (
    <DockLiveLanded selector={TERMINAL}>
      <DockPanelsScene shape="pair" />
    </DockLiveLanded>
  ),
  'dock-stack': () => <DockPanelsScene shape="stack" />,
  'dock-stack-live': () => (
    <DockLiveLanded selector={TERMINAL}>
      <DockPanelsScene shape="stack" />
    </DockLiveLanded>
  ),
  'dock-three': () => <DockPanelsScene shape="three" />,
  'dock-three-live': () => (
    <DockLiveLanded selector={TERMINAL}>
      <DockPanelsScene shape="three" />
    </DockLiveLanded>
  ),
  'dock-under-page': () => <DockPanelsScene shape="under" />,
};
