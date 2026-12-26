import type { LinkedIssue, SessionExternalTask } from '@goodboy/types';
import type { LinkedWorkView } from '../../hooks/useLinkedWork';

type Params = {
  readonly work: LinkedWorkView;
};

type TaskParams = {
  readonly task: SessionExternalTask;
};

export type LinkedOrigin =
  | { readonly kind: 'task'; readonly task: SessionExternalTask }
  | { readonly kind: 'issue'; readonly issue: LinkedIssue };

const isOnSession = ({ task }: TaskParams): boolean => task.scope !== 'branch';

export const originOf = ({ work }: Params): LinkedOrigin | null => {
  const { tasks } = work;
  const task =
    tasks.find(
      (candidate) => isOnSession({ task: candidate }) && candidate.relation === 'part-of',
    ) ??
    tasks.find((candidate) => isOnSession({ task: candidate })) ??
    tasks[0];
  if (task !== undefined) {
    return { kind: 'task', task };
  }
  const issue = work.issues[0];
  return issue === undefined ? null : { kind: 'issue', issue };
};
