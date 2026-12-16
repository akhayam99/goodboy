import type { DockRect } from './dockDropZonesOf';
import type { DropMarkShape } from './dropRoom/dropMarkShape';

type Params = {
  readonly id: string;
  readonly paneKey: string;
  readonly rect: DockRect;
};

const LINE_PX = 2;
const AFTER_PX = 4;
const HEAD_PX = 40;
const HEAD_INSET_PX = 8;
const START_PX = 12;
const CONTENT = '[role="tab"], h2, [data-dock-tab]';

const tabsEndOf = ({ paneKey }: Pick<Params, 'paneKey'>): number | null => {
  const pane = Array.from(document.querySelectorAll<HTMLElement>('[data-dock-pane]')).find(
    (element) => element.dataset.dockPane === paneKey,
  );
  const lead = pane?.querySelector('[data-dock-panel-head]')?.firstElementChild ?? null;
  if (lead === null) {
    return null;
  }
  const ends = Array.from(lead.querySelectorAll(CONTENT)).map(
    (element) => element.getBoundingClientRect().right,
  );
  return ends.length > 0 ? Math.max(...ends) : null;
};

export const dockTabInsertOf = ({ id, paneKey, rect }: Params): DropMarkShape => {
  const end = tabsEndOf({ paneKey });
  const x = Math.min(
    Math.max(end === null ? rect.x + START_PX : end + AFTER_PX, rect.x + START_PX),
    rect.x + rect.width - START_PX,
  );
  return {
    kind: 'insert',
    id,
    rect: { x, y: rect.y + HEAD_INSET_PX, width: LINE_PX, height: HEAD_PX - HEAD_INSET_PX },
    wash: { x: rect.x, y: rect.y, width: rect.width, height: HEAD_PX },
  };
};
