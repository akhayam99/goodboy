import type { DockDropZone } from './dockDropZonesOf';

type Params = {
  readonly zone: DockDropZone;
  readonly isSwap: boolean;
};

export const dockIsMerge = ({ zone, isSwap }: Params): boolean =>
  zone.placement === 'merge' && !isSwap && zone.paneKey !== null;
