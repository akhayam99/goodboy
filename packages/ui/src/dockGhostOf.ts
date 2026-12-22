import type { DockRect } from './dockDropZonesOf';
import type { DockGridColumnBox } from './dockGridColumnBox';
import type { DockGroups } from './dockLayoutAfterMove';
import type { DropRoom } from './dropRoom/DropRoom';
import { shellFrameOf, type ShellPane } from './shellFrameOf';

export type DockGhostFold = {
  readonly key: string;
  readonly into: string;
};

export type DockGhostPlace = {
  readonly key: string;
  readonly rect: DockRect;
};

export type DockGhost = {
  readonly rect: DockRect | null;
  readonly places?: ReadonlyArray<DockGhostPlace>;
  readonly frames?: ReadonlyArray<DropRoom>;
  readonly hasBody?: boolean;
};

type BoxesParams = {
  readonly boxes: ReadonlyArray<DockGridColumnBox>;
  readonly groups: DockGroups;
};

type Params = BoxesParams & {
  readonly dock: DockRect;
  readonly key: string;
};

export const dockFoldedOf = ({ boxes, groups }: BoxesParams): ReadonlyArray<DockGhostFold> =>
  boxes.flatMap((box) =>
    box.panes.flatMap((pane) =>
      (pane.tabs ?? [])
        .filter((tab) => tab !== pane.key && groups[pane.key]?.includes(tab) !== true)
        .map((tab) => ({ key: tab, into: pane.key })),
    ),
  );

type FrameParams = Params & {
  readonly panes: ReadonlyArray<ShellPane>;
};

const rectOf = ({ boxes, key, groups, panes }: FrameParams): DockRect | null => {
  const lead = boxes
    .flatMap((box) => box.panes)
    .find(
      (pane) =>
        pane.key === key ||
        pane.tabs?.includes(key) === true ||
        groups[pane.key]?.includes(key) === true,
    );
  return lead === undefined ? null : (panes.find((pane) => pane.key === lead.key)?.rect ?? null);
};

export const dockGhostOf = ({ boxes, dock, key, groups }: Params): DockGhost => {
  const { panes } = shellFrameOf({ grid: dock, boxes });
  return {
    rect: rectOf({ boxes, dock, key, groups, panes }),
    places: boxes.flatMap((box) =>
      box.panes.flatMap((pane): ReadonlyArray<DockGhostPlace> => {
        const rect = rectOf({ boxes, dock, key: pane.key, groups, panes });
        return rect === null ? [] : [{ key: pane.key, rect }];
      }),
    ),
  };
};
