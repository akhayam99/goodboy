import { isOldTask, OLD_TASK_DAYS } from './isOldTask';
import { orderInboxRecords } from './orderInboxRecords';
import { taskGroupsOf, type TaskGroup, type TaskGroupBy } from './taskGroups';
import type { InboxRecord } from './types';

export const OLD_TASKS_KEY = 'old';

const OLD_TASKS_LABEL = `No change in ${OLD_TASK_DAYS} days`;

type Params = {
  readonly records: ReadonlyArray<InboxRecord>;
  readonly groupBy: TaskGroupBy;
  readonly projectNames: Readonly<Record<string, string>>;
  readonly query: string;
  readonly now: number;
};

export const taskListGroupsOf = ({
  records,
  groupBy,
  projectNames,
  query,
  now,
}: Params): ReadonlyArray<TaskGroup> => {
  if (groupBy !== 'people' || query.trim() !== '') {
    return taskGroupsOf({ records, groupBy, projectNames });
  }
  const recent: InboxRecord[] = [];
  const old: InboxRecord[] = [];
  for (const record of records) {
    const target = isOldTask({ record, now }) ? old : recent;
    target.push(record);
  }
  const groups = taskGroupsOf({ records: recent, groupBy, projectNames });
  if (old.length === 0) {
    return groups;
  }
  return [
    ...groups,
    {
      key: OLD_TASKS_KEY,
      label: OLD_TASKS_LABEL,
      name: OLD_TASKS_LABEL,
      provider: null,
      records: orderInboxRecords({ records: old }),
    },
  ];
};
