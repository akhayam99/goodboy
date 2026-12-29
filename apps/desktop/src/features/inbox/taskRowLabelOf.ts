import { taskPriorityOf } from './taskPriorityOf';
import type { InboxRecord } from './types';

type Params = {
  readonly record: InboxRecord;
};

export const taskRowLabelOf = ({ record }: Params): string => {
  const priority = taskPriorityOf({ record });
  return [
    `${record.identifier} ${record.title}`,
    record.stateLabel,
    priority === null ? null : `${priority.label} priority`,
  ]
    .filter((part): part is string => part !== null && part !== '')
    .join(', ');
};
