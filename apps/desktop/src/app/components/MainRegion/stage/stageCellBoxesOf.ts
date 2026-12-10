import type { PaneCellBox } from '@goodboy/ui';

type Params = {
  readonly root: HTMLElement;
  readonly soloId: string;
};

const HEAD_PX = 56;

export const stageCellBoxesOf = ({ root, soloId }: Params): ReadonlyArray<PaneCellBox> => {
  const cells = Array.from(root.querySelectorAll<HTMLElement>('[data-pane-cell]'));
  const elements = cells.length > 0 ? cells : [root];
  return elements.map((element) => {
    const box = element.getBoundingClientRect();
    const rect = { x: box.x, y: box.y, width: box.width, height: box.height };
    return {
      id: element.getAttribute('data-pane-cell') ?? soloId,
      rect,
      headRect: cells.length > 0 ? { ...rect, height: Math.min(HEAD_PX, rect.height) } : null,
    };
  });
};
