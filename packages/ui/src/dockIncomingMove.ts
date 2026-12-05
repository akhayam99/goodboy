import { DOCK_BOTTOM_CAP } from './dockGridCap';
import { dockColumnsAfterMove } from './dockColumnsAfterMove';
import type { DockGroups, DockLayout } from './dockLayoutAfterMove';
import type { DockMoveTarget } from './dockMoveTarget';

type Params = {
  readonly columns: ReadonlyArray<ReadonlyArray<string>>;
  readonly groups: DockGroups;
  readonly bottom: ReadonlyArray<string>;
  readonly key: string;
  readonly target: DockMoveTarget;
};

type InsertParams = {
  readonly keys: ReadonlyArray<string>;
  readonly key: string;
  readonly index: number;
};

const insertedOf = ({ keys, key, index }: InsertParams): ReadonlyArray<string> => {
  const at = Math.max(0, Math.min(index, keys.length));
  return [...keys.slice(0, at), key, ...keys.slice(at)];
};

export const dockIncomingMove = ({
  columns,
  groups,
  bottom,
  key,
  target,
}: Params): DockLayout | null => {
  if (target.at === 'swap') {
    return null;
  }
  if (target.at === 'bottom') {
    return bottom.length >= DOCK_BOTTOM_CAP
      ? null
      : { columns, groups, bottom: insertedOf({ keys: bottom, key, index: target.index }) };
  }
  if (target.at === 'tab') {
    if (!columns.some((column) => column.includes(target.key))) {
      return null;
    }
    return {
      columns,
      groups: { ...groups, [target.key]: [...(groups[target.key] ?? [target.key]), key] },
      bottom,
    };
  }
  const moved = dockColumnsAfterMove({ columns, key, target, isDetached: true });
  return moved === null ? null : { columns: moved, groups, bottom };
};
