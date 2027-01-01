import { dockRectOf } from './dockRectOf';

type Params = {
  readonly root: ParentNode;
  readonly key: string;
};

export const dockFootLeftOf = ({ root, key }: Params): number => {
  const cells = Array.from(root.querySelectorAll<HTMLElement>('[data-dock-bottom-pane]'));
  const wrap = root.querySelector('[data-dock-foot]');
  const page = root.querySelector('[data-drawer-main]');
  const isLast = cells.length === 1 && cells[0]?.dataset.dockBottomPane === key;
  if (!isLast || wrap === null || page === null) {
    return 0;
  }
  const edge = dockRectOf({ element: wrap });
  const shown = dockRectOf({ element: page });
  return Math.max(0, edge.y + edge.height - shown.y - shown.height);
};
