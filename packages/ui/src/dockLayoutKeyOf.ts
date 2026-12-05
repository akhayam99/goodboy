import type { DockGroups } from './dockLayoutAfterMove';

type Params = {
  readonly columns: ReadonlyArray<ReadonlyArray<string>>;
  readonly groups: DockGroups;
  readonly bottom: ReadonlyArray<string>;
};

export const dockLayoutKeyOf = ({ columns, groups, bottom }: Params): string =>
  JSON.stringify({ columns, groups, bottom });
