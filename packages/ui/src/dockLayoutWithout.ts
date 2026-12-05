import { dockGroupLeadOf } from './dockGroupLeadOf';
import type { DockGroups, DockLayout } from './dockLayoutAfterMove';

type Params = {
  readonly columns: ReadonlyArray<ReadonlyArray<string>>;
  readonly groups: DockGroups;
  readonly key: string;
};

type AtParams = {
  readonly at: string;
};

export const dockLayoutWithout = ({ columns, groups, key }: Params): DockLayout | null => {
  const lead = dockGroupLeadOf({ groups, key });
  if (lead === null) {
    if (!columns.some((column) => column.includes(key))) {
      return null;
    }
    return {
      columns: columns
        .map((column) => column.filter((at) => at !== key))
        .filter((column) => column.length > 0),
      groups,
    };
  }
  const remaining = (groups[lead] ?? []).filter((candidate) => candidate !== key);
  const nextLead = key === lead ? remaining[0] : lead;
  if (nextLead === undefined) {
    return null;
  }
  const relead = ({ at }: AtParams): string => (key === lead && at === lead ? nextLead : at);
  const rest = Object.fromEntries(Object.entries(groups).filter(([known]) => known !== lead));
  return {
    columns: columns.map((column) => column.map((at) => relead({ at }))),
    groups: remaining.length > 1 ? { ...rest, [nextLead]: remaining } : rest,
  };
};
