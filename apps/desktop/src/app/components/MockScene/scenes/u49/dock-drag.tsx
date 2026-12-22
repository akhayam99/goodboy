import type { ComponentType } from 'react';
import { DockLiveLanded } from './DockLiveLanded';
import { ThemedScene } from '../u37/ThemedScene';
import { DockPanelsScene } from './DockPanelsScene';

const TERMINAL = '[data-dock-pane="terminal"]';

const MONITORING_FOOT = '[data-dock-bottom-pane="monitoring"]';

export const U49_DOCK_DRAG_SCENES: Readonly<Record<string, ComponentType>> = {
  'dock-foot-live': () => (
    <ThemedScene theme="dark">
      <DockLiveLanded selector={MONITORING_FOOT}>
        <DockPanelsScene shape="foot" />
      </DockLiveLanded>
    </ThemedScene>
  ),
  'dock-foot-live-last': () => (
    <ThemedScene theme="dark">
      <DockLiveLanded selector={MONITORING_FOOT}>
        <DockPanelsScene shape="footLast" />
      </DockLiveLanded>
    </ThemedScene>
  ),
  'dock-foot-live-light': () => (
    <ThemedScene theme="light">
      <DockLiveLanded selector={MONITORING_FOOT}>
        <DockPanelsScene shape="foot" />
      </DockLiveLanded>
    </ThemedScene>
  ),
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
