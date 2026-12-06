import type { DockGroups } from './dockLayoutAfterMove';

type Params = {
  readonly columns: ReadonlyArray<ReadonlyArray<string>>;
  readonly groups: DockGroups;
  readonly bottom: ReadonlyArray<string>;
  readonly key: string;
};

export const dockIsPresentIn = ({ columns, groups, bottom, key }: Params): boolean =>
  columns.some((column) => column.includes(key)) ||
  bottom.includes(key) ||
  Object.values(groups).some((keys) => keys.includes(key));
