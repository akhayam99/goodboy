import type { PaneRect } from '../pane/paneTree';

type Params = {
  readonly before: ReadonlyMap<string, PaneRect>;
  readonly after: ReadonlyMap<string, PaneRect>;
};

export type LayoutMove = {
  readonly id: string;
  readonly from: PaneRect;
  readonly to: PaneRect;
};

const MOVE_PX = 1;

type MovedParams = {
  readonly from: PaneRect;
  readonly to: PaneRect;
};

const isMoved = ({ from, to }: MovedParams): boolean =>
  Math.abs(from.x - to.x) > MOVE_PX ||
  Math.abs(from.y - to.y) > MOVE_PX ||
  Math.abs(from.width - to.width) > MOVE_PX ||
  Math.abs(from.height - to.height) > MOVE_PX;

export const layoutMovesOf = ({ before, after }: Params): ReadonlyArray<LayoutMove> =>
  Array.from(after.entries()).flatMap(([id, to]): ReadonlyArray<LayoutMove> => {
    const from = before.get(id);
    return from !== undefined && isMoved({ from, to }) ? [{ id, from, to }] : [];
  });
