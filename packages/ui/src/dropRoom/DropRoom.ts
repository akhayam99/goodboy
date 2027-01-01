import type { PaneRect } from '../pane/paneTree';

export type DropRoom = {
  readonly id: string;
  readonly from: PaneRect;
  readonly to: PaneRect;
  readonly isSizedByItself?: boolean;
};
