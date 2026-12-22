import { dropMeasuredAtRest } from './dropRoom/dropRoomRest';
import { dockDistinctZonesOf } from './dockDistinctZonesOf';
import type { CanDropParams } from './dockDropZonesOf';
import type { DockGridColumnBox } from './dockGridColumnBox';
import type { DockGroups } from './dockLayoutAfterMove';
import type { DockStageSource } from './dockStageSpot';
import { dockPaneElementsOf, type DockPress } from './dockPressOf';
import { dockPressZonesOf } from './dockPressZonesOf';
import { dockRectOf } from './dockRectOf';

type Params = {
  readonly root: HTMLElement;
  readonly grid: HTMLDivElement | null;
  readonly press: DockPress;
  readonly columns: ReadonlyArray<ReadonlyArray<string>>;
  readonly groups: DockGroups;
  readonly bottom: ReadonlyArray<string>;
  readonly bottomHeight: number | null;
  readonly boxes: ReadonlyArray<DockGridColumnBox>;
  readonly canDrop: (params: CanDropParams) => boolean;
  readonly boxesOf: (params: CanDropParams) => ReadonlyArray<DockGridColumnBox> | null;
  readonly stage?: DockStageSource | null;
};

const frozenPressOf = ({ grid, ...rest }: Params): DockPress => {
  const { zones, dock } = dockPressZonesOf({ grid, ...rest });
  const dockPanes =
    grid === null
      ? []
      : dockPaneElementsOf({ grid }).map((element) => ({
          key: element.dataset.dockPane ?? '',
          rect: dockRectOf({ element }),
        }));
  const footPanes = Array.from(
    rest.root.querySelectorAll<HTMLElement>('[data-dock-bottom-pane]'),
  ).map((element) => ({
    key: element.dataset.dockBottomPane ?? '',
    rect: dockRectOf({ element }),
  }));
  const panes = [...dockPanes, ...footPanes];
  return {
    ...rest.press,
    isActive: true,
    zones: rest.press.isKeyboard ? dockDistinctZonesOf({ zones, keepId: null }) : zones,
    dock,
    panes,
  };
};

export const dockFrozenPressOf = ({ grid, ...rest }: Params): DockPress =>
  dropMeasuredAtRest({ measure: () => frozenPressOf({ grid, ...rest }) });
