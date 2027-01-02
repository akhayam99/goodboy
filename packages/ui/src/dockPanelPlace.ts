import type { DockMoveTarget } from './dockMoveTarget';
import type { PaneSide } from './pane/paneTree';

export type DockPanelPlace = {
  readonly side: PaneSide;
  readonly isCurrent: boolean;
  readonly target: DockMoveTarget;
};
