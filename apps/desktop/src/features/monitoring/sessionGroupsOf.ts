import type { Project, Session } from '@goodboy/types';
import { projectById } from '../../store/slices/projects/projectIndex';
import { sessionById } from '../../store/slices/sessions/sessionIndex';
import type { MonitorGroups, MonitorItem, MonitorSort, SessionGroup } from './monitorItem';
import type { OwnedMount } from './ownedMountsOf';

export type DiskParams = {
  readonly path: string;
};

type Params = {
  readonly items: ReadonlyArray<MonitorItem>;
  readonly sessions: ReadonlyArray<Pick<Session, 'id' | 'goal'>>;
  readonly projects: ReadonlyArray<Pick<Project, 'id' | 'name'>>;
  readonly diskOf: (params: DiskParams) => number | null;
  readonly sort: MonitorSort;
};

type SortKey = {
  readonly cpu: number;
  readonly memory: number;
  readonly newest: number;
  readonly name: string;
};

type Ranked<Value> = {
  readonly value: Value;
  readonly key: SortKey;
};

type CompareParams = {
  readonly a: SortKey;
  readonly b: SortKey;
  readonly sort: MonitorSort;
};

type TieParams = {
  readonly delta: number;
  readonly a: SortKey;
  readonly b: SortKey;
};

const tieByName = ({ delta, a, b }: TieParams): number =>
  delta !== 0 ? delta : a.name.localeCompare(b.name);

const compareKeys = ({ a, b, sort }: CompareParams): number => {
  switch (sort) {
    case 'cpu':
      return tieByName({ delta: b.cpu - a.cpu, a, b });
    case 'memory':
      return tieByName({ delta: b.memory - a.memory, a, b });
    case 'new':
      return tieByName({ delta: b.newest - a.newest, a, b });
    case 'name':
      return a.name.localeCompare(b.name);
    default: {
      const unreachable: never = sort;
      return unreachable;
    }
  }
};

type RankParams<Value> = {
  readonly ranked: ReadonlyArray<Ranked<Value>>;
  readonly sort: MonitorSort;
};

const orderedOf = <Value>({ ranked, sort }: RankParams<Value>): ReadonlyArray<Value> =>
  [...ranked].sort((a, b) => compareKeys({ a: a.key, b: b.key, sort })).map((entry) => entry.value);

type ItemParams = {
  readonly item: MonitorItem;
};

const itemKeyOf = ({ item }: ItemParams): SortKey => ({
  cpu: item.cpuPercent ?? 0,
  memory: item.memoryBytes,
  newest: item.startedAt ?? 0,
  name: item.name,
});

type GroupParams = {
  readonly group: SessionGroup;
};

const groupKeyOf = ({ group }: GroupParams): SortKey => ({
  cpu: group.cpuPercent,
  memory: group.memoryBytes,
  newest: Math.max(0, ...group.items.map((item) => item.startedAt ?? 0)),
  name: group.title,
});

type OrderItemsParams = {
  readonly items: ReadonlyArray<MonitorItem>;
  readonly sort: MonitorSort;
};

export const orderedItemsOf = ({ items, sort }: OrderItemsParams): ReadonlyArray<MonitorItem> =>
  orderedOf({ ranked: items.map((item) => ({ value: item, key: itemKeyOf({ item }) })), sort });

type WhereParams = {
  readonly mount: OwnedMount;
  readonly projects: ReadonlyArray<Pick<Project, 'id' | 'name'>>;
};

const whereOf = ({ mount, projects }: WhereParams): string => {
  const project = projectById(projects, mount.projectId);
  return project === undefined ? mount.branch : `${project.name} · ${mount.branch}`;
};

export const sessionGroupsOf = ({
  items,
  sessions,
  projects,
  diskOf,
  sort,
}: Params): MonitorGroups => {
  const byMount = new Map<string, MonitorItem[]>();
  const outside: MonitorItem[] = [];
  for (const item of items) {
    if (item.mount === null) {
      outside.push(item);
      continue;
    }
    byMount.set(item.mount.mountId, [...(byMount.get(item.mount.mountId) ?? []), item]);
  }
  const groups: SessionGroup[] = [];
  for (const members of byMount.values()) {
    const mount = members[0]?.mount;
    if (mount === undefined || mount === null) {
      continue;
    }
    groups.push({
      key: mount.mountId,
      mount,
      sessionId: mount.sessionId,
      title: sessionById(sessions, mount.sessionId)?.goal ?? mount.branch,
      where: whereOf({ mount, projects }),
      items: orderedItemsOf({ items: members, sort }),
      cpuPercent: members.reduce((sum, item) => sum + (item.cpuPercent ?? 0), 0),
      memoryBytes: members.reduce((sum, item) => sum + item.memoryBytes, 0),
      diskBytes: diskOf({ path: mount.worktreePath }),
    });
  }
  return {
    groups: orderedOf({
      ranked: groups.map((group) => ({ value: group, key: groupKeyOf({ group }) })),
      sort,
    }),
    outside: orderedItemsOf({ items: outside, sort }),
  };
};
