import type { DistinctTask } from '../../../../shared/utils/distinctTasks';
import { taskIdentityKey } from '../../../../shared/utils/taskIdentityKey';

export type UnlinkedTask = {
  readonly key: string;
  readonly identifier: string;
  readonly operationId: string;
  readonly index: number;
};

export type LinkedEntry =
  | { readonly kind: 'linked'; readonly key: string; readonly item: DistinctTask }
  | { readonly kind: 'unlinked'; readonly key: string; readonly task: UnlinkedTask };

type Params = {
  readonly tasks: ReadonlyArray<DistinctTask>;
  readonly unlinked: ReadonlyArray<UnlinkedTask>;
};

export const unlinkedAmong = ({ tasks, unlinked }: Params): ReadonlyArray<LinkedEntry> => {
  const entries: LinkedEntry[] = tasks.map((item) => ({
    kind: 'linked',
    key: taskIdentityKey({ task: item.task }),
    item,
  }));
  const linkedKeys = new Set(entries.map(({ key }) => key));
  const gone = unlinked
    .filter(({ key }) => !linkedKeys.has(key))
    .sort((left, right) => left.index - right.index);
  for (const task of gone) {
    entries.splice(task.index, 0, { kind: 'unlinked', key: task.key, task });
  }
  return entries;
};
