import { OLD_TASKS_KEY } from './taskListGroupsOf';
import type { TaskGroup } from './taskGroups';
import type { InboxRecord } from './types';

type Params = {
  readonly groups: ReadonlyArray<TaskGroup>;
  readonly held: ReadonlyArray<TaskGroup>;
};

type HeldTaskGroups = {
  readonly shown: ReadonlyArray<TaskGroup>;
  readonly held: ReadonlyArray<TaskGroup>;
};

type LiveRecord = {
  readonly record: InboxRecord;
  readonly groupKey: string;
};

type GroupParams = {
  readonly group: TaskGroup;
};

const isOldGroup = ({ group }: GroupParams): boolean => group.key === OLD_TASKS_KEY;

export const heldTaskGroupsOf = ({ groups, held }: Params): HeldTaskGroups => {
  const liveRecords = new Map<string, LiveRecord>(
    groups.flatMap((group) =>
      group.records.map((record) => [record.key, { record, groupKey: group.key }] as const),
    ),
  );
  const liveGroups = new Map(groups.map((group) => [group.key, group] as const));
  const heldKeys = new Set(held.map((group) => group.key));
  const known: ReadonlyArray<TaskGroup> = [
    ...held,
    ...groups
      .filter((group) => !heldKeys.has(group.key))
      .map((group) => ({ ...group, records: [] })),
  ];
  const ordered = [
    ...known.filter((group) => !isOldGroup({ group })),
    ...known.filter((group) => isOldGroup({ group })),
  ];
  const placed = new Set<string>();
  const stayingOf = ({ group }: GroupParams): ReadonlyArray<InboxRecord> =>
    group.records.flatMap(({ key }) => {
      const live = liveRecords.get(key);
      if (live === undefined || placed.has(key)) {
        return [];
      }
      if (isOldGroup({ group }) && live.groupKey !== group.key) {
        return [];
      }
      placed.add(key);
      return [live.record];
    });
  const staying = ordered.map((group) => ({ group, records: stayingOf({ group }) }));
  const next = staying.map(({ group, records }) => {
    const live = liveGroups.get(group.key);
    const arrivals = (live?.records ?? []).filter((record) => !placed.has(record.key));
    const head = live ?? group;
    return {
      shown: { ...head, records: [...records, ...arrivals] },
      held: { ...head, records: [...group.records, ...arrivals] },
    };
  });
  return {
    shown: next.map(({ shown }) => shown).filter((group) => group.records.length > 0),
    held: next.map((entry) => entry.held),
  };
};
