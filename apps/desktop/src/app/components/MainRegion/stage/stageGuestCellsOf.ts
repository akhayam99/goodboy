import type { PaneCellBox } from '@goodboy/ui';

type Params = {
  readonly root: Element;
};

const CELLS = '[data-pane-cell], [data-pane-guest], [data-pane-solo]';

export const stageGuestCellsOf = ({ root }: Params): ReadonlyArray<PaneCellBox> =>
  Array.from(root.querySelectorAll<HTMLElement>(CELLS)).flatMap((element) => {
    const id =
      element.dataset.paneCell ?? element.dataset.paneGuest ?? element.dataset.paneSolo ?? null;
    const box = element.getBoundingClientRect();
    return id === null
      ? []
      : [{ id, rect: { x: box.x, y: box.y, width: box.width, height: box.height } }];
  });
