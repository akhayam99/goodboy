import type { ProjectId, SessionExternalTask, SessionExternalTaskProvider } from '@goodboy/types';

type Params = {
  readonly task: Pick<SessionExternalTask, 'provider' | 'projectId' | 'branch' | 'scope'>;
  readonly projectId: ProjectId | null;
  readonly branch: string | null;
};

const NUMBERED_PER_REPOSITORY: ReadonlySet<SessionExternalTaskProvider> = new Set([
  'github',
  'gitlab',
  'bitbucket',
]);

export const isTaskOnBranch = ({ task, projectId, branch }: Params): boolean => {
  const taskBranch = task.branch ?? null;
  if (taskBranch !== null && branch !== null && taskBranch !== branch) {
    return false;
  }
  const taskProjectId = task.projectId ?? null;
  if (NUMBERED_PER_REPOSITORY.has(task.provider)) {
    return taskProjectId !== null && taskProjectId === projectId;
  }
  if (taskProjectId === null || projectId === null || taskProjectId === projectId) {
    return true;
  }
  return task.scope !== 'branch';
};
