import type { DockRect } from './dockDropZonesOf';
import { dockRectOf } from './dockRectOf';

type Params = {
  readonly grid: HTMLElement | null;
  readonly key: string | null;
};

export const dockPaneRectOf = ({ grid, key }: Params): DockRect | null => {
  if (grid === null || key === null) {
    return null;
  }
  const element = Array.from(grid.querySelectorAll<HTMLElement>('[data-dock-pane]')).find(
    (candidate) => candidate.dataset.dockPane === key,
  );
  return element === undefined ? null : dockRectOf({ element });
};
