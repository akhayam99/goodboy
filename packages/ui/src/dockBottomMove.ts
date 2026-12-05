import { DOCK_BOTTOM_CAP } from './dockGridCap';
import { dockColumnsAfterMove } from './dockColumnsAfterMove';
import { dockGroupLeadOf } from './dockGroupLeadOf';
import type { DockGroups, DockLayout } from './dockLayoutAfterMove';
import { dockLayoutWithout } from './dockLayoutWithout';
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

type SwapParams = {
  readonly keys: ReadonlyArray<string>;
  readonly from: string;
  readonly to: string;
};

const insertedOf = ({ keys, key, index }: InsertParams): ReadonlyArray<string> => {
  const at = Math.max(0, Math.min(index, keys.length));
  return [...keys.slice(0, at), key, ...keys.slice(at)];
};

const swappedOf = ({ keys, from, to }: SwapParams): ReadonlyArray<string> =>
  keys.map((candidate) => (candidate === from ? to : candidate));

type BottomMoveParams = Pick<Params, 'bottom' | 'key' | 'target'>;

export const isBottomMove = ({ bottom, key, target }: BottomMoveParams): boolean =>
  target.at === 'bottom' ||
  bottom.includes(key) ||
  (target.at === 'swap' && bottom.includes(target.key));

const sentOf = ({ columns, groups, bottom, key, target }: Params): DockLayout | null => {
  if (target.at !== 'bottom' || bottom.length >= DOCK_BOTTOM_CAP) {
    return null;
  }
  const without = dockLayoutWithout({ columns, groups, key });
  if (without === null) {
    return null;
  }
  return { ...without, bottom: insertedOf({ keys: bottom, key, index: target.index }) };
};

const reorderedOf = ({ columns, groups, bottom, key, target }: Params): DockLayout | null => {
  if (target.at !== 'bottom') {
    return null;
  }
  const rest = bottom.filter((candidate) => candidate !== key);
  return { columns, groups, bottom: insertedOf({ keys: rest, key, index: target.index }) };
};

const singleOf = ({ columns, groups, key }: Pick<Params, 'columns' | 'groups' | 'key'>): boolean =>
  dockGroupLeadOf({ groups, key }) === null && columns.some((column) => column.includes(key));

const swappedAcrossOf = ({ columns, groups, bottom, key, target }: Params): DockLayout | null => {
  if (target.at !== 'swap') {
    return null;
  }
  const isFromBottom = bottom.includes(key);
  const dockKey = isFromBottom ? target.key : key;
  const bottomKey = isFromBottom ? key : target.key;
  if (!singleOf({ columns, groups, key: dockKey })) {
    return null;
  }
  return {
    columns: columns.map((column) => swappedOf({ keys: column, from: dockKey, to: bottomKey })),
    groups,
    bottom: swappedOf({ keys: bottom, from: bottomKey, to: dockKey }),
  };
};

const returnedOf = ({ columns, groups, bottom, key, target }: Params): DockLayout | null => {
  const rest = bottom.filter((candidate) => candidate !== key);
  if (target.at === 'swap') {
    return swappedAcrossOf({ columns, groups, bottom, key, target });
  }
  if (target.at === 'tab') {
    if (!columns.some((column) => column.includes(target.key))) {
      return null;
    }
    return {
      columns,
      groups: { ...groups, [target.key]: [...(groups[target.key] ?? [target.key]), key] },
      bottom: rest,
    };
  }
  if (target.at === 'bottom') {
    return null;
  }
  const moved = dockColumnsAfterMove({ columns, key, target, isDetached: true });
  return moved === null ? null : { columns: moved, groups, bottom: rest };
};

export const dockBottomMove = ({
  columns,
  groups,
  bottom,
  key,
  target,
}: Params): DockLayout | null => {
  const params = { columns, groups, bottom, key, target };
  if (target.at === 'bottom') {
    return bottom.includes(key) ? reorderedOf(params) : sentOf(params);
  }
  if (target.at === 'swap' && !bottom.includes(key)) {
    return swappedAcrossOf(params);
  }
  return returnedOf(params);
};
