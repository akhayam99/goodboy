import type { PaneCellBox } from '@goodboy/ui';

type Params = {
  readonly root: Element;
};

export const stageGuestCellsOf = ({ root }: Params): ReadonlyArray<PaneCellBox> =>
  Array.from(root.querySelectorAll<HTMLElement>('[data-pane-cell], [data-pane-guest]')).flatMap(
    (element) => {
      const id = element.getAttribute('data-pane-cell') ?? element.getAttribute('data-pane-guest');
      const box = element.getBoundingClientRect();
      return id === null
        ? []
        : [{ id, rect: { x: box.x, y: box.y, width: box.width, height: box.height } }];
    },
  );
