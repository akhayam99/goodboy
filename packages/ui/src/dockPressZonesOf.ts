import { dockBoxShapeOf } from './dockBoxShapeOf';
import {
  dockDropZonesOf,
  type CanDropParams,
  type DockDropZone,
  type DockRect,
} from './dockDropZonesOf';
import { dockFoldedByPaneOf } from './dockFoldedByPaneOf';
import { dockFoldsAddedOf } from './dockFoldsAddedOf';
import { dockFoldedOf } from './dockGhostOf';
import type { DockGridColumnBox } from './dockGridColumnBox';
import { dockFootOf } from './dockFootOf';
import { dockFootZonesOf } from './dockFootZonesOf';
import { dockIsPresentIn } from './dockIsPresentIn';
import type { DockGroups } from './dockLayoutAfterMove';
import { dockOpenZoneOf } from './dockOpenZoneOf';
import { dockPaneRectOf } from './dockPaneRectOf';
import type { DockStageSource } from './dockStageSpot';
import { dockStageZonesOf } from './dockStageZonesOf';
import { dockPaneElementsOf, type DockPress } from './dockPressOf';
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

type PressZones = {
  readonly zones: ReadonlyArray<DockDropZone>;
  readonly dock: DockRect | null;
};

export const dockPressZonesOf = ({
  root,
  grid,
  press,
  columns,
  groups,
  bottom,
  bottomHeight,
  boxes,
  canDrop,
  boxesOf,
  stage = null,
}: Params): PressZones => {
  const was = dockFoldedOf({ boxes, groups });
  const isOpenIntake = press.intake?.isOpen === true;
  const shared = {
    dragKey: press.key,
    unit: press.unit,
    columns,
    groups,
    bottom,
    canDrop,
    isIncoming:
      press.intake !== null && !dockIsPresentIn({ columns, groups, bottom, key: press.key }),
  };
  const inDock =
    grid === null || isOpenIntake
      ? []
      : dockDropZonesOf({
          ...shared,
          panes: dockPaneElementsOf({ grid }).map((element) => ({
            key: element.dataset.dockPane ?? '',
            rect: dockRectOf({ element }),
          })),
          dock: dockRectOf({ element: grid }),
          folded: dockFoldedByPaneOf({ folded: was }),
        }).filter((zone) => {
          const after = boxesOf(zone.layout);
          return (
            after === null ||
            (dockBoxShapeOf({ boxes: after }) !== dockBoxShapeOf({ boxes }) &&
              dockFoldsAddedOf({ was, boxes: after, groups: zone.layout.groups }).length === 0)
          );
        });
  const foot = dockFootOf({ root, height: bottomHeight });
  const atFoot =
    foot === null || isOpenIntake
      ? []
      : dockFootZonesOf({ shared, foot, hasDock: grid !== null && boxes.length > 0 });
  const atStage =
    stage === null || isOpenIntake
      ? []
      : dockStageZonesOf({
          spots: stage.spotsOf({ key: press.key }),
          layout: { columns, groups, bottom },
        });
  const dock = grid === null ? null : dockRectOf({ element: grid });
  return {
    zones:
      isOpenIntake && dock !== null
        ? [
            dockOpenZoneOf({
              key: press.key,
              dock,
              pane: dockPaneRectOf({ grid, key: press.key }),
              layout: shared,
            }),
          ]
        : [...inDock, ...atFoot, ...atStage],
    dock,
  };
};
