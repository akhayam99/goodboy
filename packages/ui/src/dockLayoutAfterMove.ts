import { dockBottomMove, isBottomMove } from './dockBottomMove';
import { dockColumnsAfterMove } from './dockColumnsAfterMove';
import { dockGroupLeadOf } from './dockGroupLeadOf';
import { dockIncomingMove } from './dockIncomingMove';
import type { DockMoveTarget, DockMoveUnit } from './dockMoveTarget';

type Columns = ReadonlyArray<ReadonlyArray<string>>;

export type DockGroups = Readonly<Record<string, ReadonlyArray<string>>>;

export type DockLayout = {
  readonly columns: Columns;
  readonly groups: DockGroups;
  readonly bottom?: ReadonlyArray<string>;
};

type Params = DockLayout & {
  readonly key: string;
  readonly unit: DockMoveUnit;
  readonly target: DockMoveTarget;
  readonly isIncoming?: boolean;
};

type AtParams = {
  readonly at: string;
};

type WithParams = {
  readonly groups: DockGroups;
  readonly lead: string;
  readonly keys: ReadonlyArray<string>;
};

type WithoutParams = {
  readonly groups: DockGroups;
  readonly lead: string;
};

const groupsWith = ({ groups, lead, keys }: WithParams): DockGroups => ({
  ...groups,
  [lead]: keys,
});

const groupsWithout = ({ groups, lead }: WithoutParams): DockGroups =>
  Object.fromEntries(Object.entries(groups).filter(([known]) => known !== lead));

const layoutShapeOf = ({ columns, groups, bottom = [] }: DockLayout): string =>
  JSON.stringify({ columns, groups, bottom });

type ChangedParams = {
  readonly before: DockLayout;
  readonly after: DockLayout;
};

const changed = ({ before, after }: ChangedParams): DockLayout | null =>
  layoutShapeOf(before) === layoutShapeOf(after) ? null : after;

const cellMoveOf = ({ columns, groups, key, target }: Params): DockLayout | null => {
  const cell = dockGroupLeadOf({ groups, key }) ?? key;
  const moved = dockColumnsAfterMove({ columns, key: cell, target });
  if (moved === null) {
    return null;
  }
  if (target.at !== 'tab') {
    return { columns: moved, groups };
  }
  const own = groups[cell] ?? [cell];
  const kept = groupsWithout({ groups, lead: cell });
  return {
    columns: moved,
    groups: groupsWith({
      groups: kept,
      lead: target.key,
      keys: [...(kept[target.key] ?? [target.key]), ...own],
    }),
  };
};

type KeepsParams = {
  readonly layout: DockLayout;
  readonly lead: string;
  readonly keeps: ReadonlyArray<string>;
};

const layoutKeeping = ({ layout, lead, keeps }: KeepsParams): DockLayout => {
  const own = layout.groups[lead] ?? [lead];
  const extra = keeps.filter((keep) => keep !== lead && !own.includes(keep));
  if (extra.length === 0) {
    return layout;
  }
  const columns = layout.columns
    .map((column) => column.filter((at) => !extra.includes(at)))
    .filter((column) => column.length > 0);
  const kept = Object.fromEntries(
    Object.entries(layout.groups).filter(([known]) => !extra.includes(known)),
  );
  return {
    columns,
    groups: { ...kept, [lead]: [lead, ...extra, ...own.filter((at) => at !== lead)] },
  };
};

type TearParams = Params & {
  readonly lead: string;
};

const tearOutOf = ({ columns, groups, key, target, lead }: TearParams): DockLayout | null => {
  const group = groups[lead] ?? [];
  const remaining = group.filter((candidate) => candidate !== key);
  const nextLead = key === lead ? remaining[0] : lead;
  if (
    nextLead === undefined ||
    target.at === 'swap' ||
    target.at === 'bottom' ||
    target.at === 'stage'
  ) {
    return null;
  }
  const relead = ({ at }: AtParams): string => (key === lead && at === lead ? nextLead : at);
  const rekeyed = columns.map((column) => column.map((at) => relead({ at })));
  const trimmed = groupsWithout({ groups, lead });
  const kept =
    remaining.length > 1
      ? groupsWith({ groups: trimmed, lead: nextLead, keys: remaining })
      : trimmed;
  if (target.at === 'tab') {
    const into = relead({ at: target.key });
    if (into === nextLead || !rekeyed.some((column) => column.includes(into))) {
      return null;
    }
    return {
      columns: rekeyed,
      groups: groupsWith({ groups: kept, lead: into, keys: [...(kept[into] ?? [into]), key] }),
    };
  }
  const retargeted = target.at === 'page' ? target : { ...target, key: relead({ at: target.key }) };
  const moved = dockColumnsAfterMove({
    columns: rekeyed,
    key,
    target: retargeted,
    isDetached: true,
  });
  return moved === null ? null : { columns: moved, groups: kept };
};

type MovedParams = {
  readonly params: Params;
  readonly bottom: ReadonlyArray<string>;
  readonly lead: string | null;
};

const dockMovedOf = ({ params, bottom, lead }: MovedParams): DockLayout | null => {
  const { columns, groups, key, unit, target, isIncoming = false } = params;
  if (isIncoming) {
    return dockIncomingMove({ columns, groups, bottom, key, target });
  }
  if (isBottomMove({ bottom, key, target })) {
    return dockBottomMove({ columns, groups, bottom, key, target });
  }
  return unit === 'panel' && lead !== null ? tearOutOf({ ...params, lead }) : cellMoveOf(params);
};

export const dockLayoutAfterMove = ({
  columns,
  groups,
  bottom = [],
  key,
  unit,
  target,
  isIncoming = false,
}: Params): DockLayout | null => {
  const before = { columns, groups, bottom };
  const lead = dockGroupLeadOf({ groups, key });
  const params = { columns, groups, key, unit, target, isIncoming };
  const moved = dockMovedOf({ params, bottom, lead });
  const kept =
    moved === null || target.at !== 'tab' || target.keeps === undefined
      ? moved
      : layoutKeeping({ layout: moved, lead: target.key, keeps: target.keeps });
  if (kept === null) {
    return null;
  }
  return changed({
    before,
    after: kept.bottom === undefined && bottom.length > 0 ? { ...kept, bottom } : kept,
  });
};
