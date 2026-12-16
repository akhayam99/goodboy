import type { DockRect } from './dockDropZonesOf';
import type { PaneSide } from './pane/paneTree';

export type DockStageSpot = {
  readonly id: string;
  readonly anchorId: string;
  readonly side: PaneSide;
  readonly hit: DockRect;
  readonly bar: DockRect;
  readonly landing: DockRect;
  readonly label: string;
  readonly isGutter: boolean;
};

type SpotsParams = {
  readonly key: string;
};

export type DockStageSource = {
  readonly spotsOf: (params: SpotsParams) => ReadonlyArray<DockStageSpot>;
};
