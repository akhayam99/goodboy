import type { ComponentType } from 'react';
import { DockLiveLanded } from '../u49/DockLiveLanded';
import { OverviewCardDockedScene } from './OverviewCardDockedScene';

export const U63_DOCK_CARD_SCENES: Readonly<Record<string, ComponentType>> = {
  'dock-card-pull-request': OverviewCardDockedScene,
  'dock-card-pull-request-live': () => (
    <DockLiveLanded selector="[data-dock-pane]">
      <OverviewCardDockedScene />
    </DockLiveLanded>
  ),
};
