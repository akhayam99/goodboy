import { useMemo } from 'react';
import type {
  LinkedIssue,
  SessionExternalTask,
  SessionExternalTaskProvider,
  SessionId,
} from '@goodboy/types';
import { EMPTY_ARRAY, useAppStore } from '../../../../store';
import { gitlabSessionOf } from '../../../../store/slices/mount-request/requestOf';
import { selectActiveProjectPrs } from '../../../../store/slices/github/activeProjectPrs';
import { useSessionRepo } from '../../../../store/slices/worktrees/useSessionRepo';
import { useMountRows } from '../../../../shared/hooks/useMountRows';
import { distinctTasks, type DistinctTask } from '../../../../shared/utils/distinctTasks';
import { taskIdentityKey } from '../../../../shared/utils/taskIdentityKey';
import { branchRequests } from '../../branchRequests';
import { githubRefOf } from '../../githubRefOf';
import { buildWorkItems } from '../../workItems';

type Params = {
  readonly sessionId: SessionId;
};

export type LinkedWorkView = {
  readonly tasks: ReadonlyArray<SessionExternalTask>;
  readonly issues: ReadonlyArray<LinkedIssue>;
  readonly current: ReadonlyArray<DistinctTask>;
  readonly earlier: ReadonlyArray<DistinctTask>;
  readonly count: number;
};

type UrlParams = {
  readonly url: string;
};

type SortParams = {
  readonly tasks: ReadonlyArray<DistinctTask>;
};

const PROVIDER_ORDER: Record<SessionExternalTaskProvider, number> = {
  linear: 0,
  sentry: 1,
  gitlab: 2,
  github: 3,
  jira: 4,
  bitbucket: 5,
  slack: 6,
};

const byProvider = ({ tasks }: SortParams): ReadonlyArray<DistinctTask> =>
  [...tasks].sort(
    (left, right) => PROVIDER_ORDER[left.task.provider] - PROVIDER_ORDER[right.task.provider],
  );

export const useLinkedWork = ({ sessionId }: Params): LinkedWorkView => {
  const linkedIssues = useAppStore(
    (state) => state.sessionGithub[sessionId]?.linkedIssues ?? EMPTY_ARRAY,
  );
  const externalTasks = useAppStore(
    (state) => state.sessionExternalTasks[sessionId] ?? EMPTY_ARRAY,
  );
  const groups = useMountRows({ sessionId });
  const currentRepo = useSessionRepo({ sessionId });
  const currentProjectId = currentRepo?.projectId ?? null;
  const currentBranch = currentRepo?.branch ?? null;
  const branchPrs = useAppStore((state) => selectActiveProjectPrs({ state, sessionId }));
  const mr = useAppStore((state) => gitlabSessionOf({ state, sessionId })?.mr ?? null);

  return useMemo(() => {
    const mountRows = groups.flatMap((group) => [...group.rows, ...group.finishedRows]);
    const requestRefs = new Set(
      mountRows.flatMap((row) => {
        const ref =
          row.request?.provider === 'github' ? githubRefOf({ url: row.request.url }) : null;
        return ref === null ? [] : [ref];
      }),
    );
    const isRequest = ({ url }: UrlParams): boolean => {
      const ref = githubRefOf({ url });
      return ref !== null && requestRefs.has(ref);
    };
    const tasks = externalTasks.filter(
      (task) => task.provider !== 'github' || !isRequest({ url: task.url }),
    );
    const taskRefs = new Set(
      tasks.flatMap((task) => {
        const ref = task.provider === 'github' ? githubRefOf({ url: task.url }) : null;
        return ref === null ? [] : [ref];
      }),
    );
    const issues = linkedIssues.filter((issue) => {
      const ref = githubRefOf({ url: issue.url });
      return ref === null || (!requestRefs.has(ref) && !taskRefs.has(ref));
    });
    const work = buildWorkItems({
      tasks,
      currentProjectId,
      currentBranch,
      branchPrs: branchRequests({ prs: branchPrs, mr, branch: currentBranch }),
      mountBranches: mountRows.map((row) => ({
        branch: row.branch,
        projectId: row.projectId,
        state: row.request?.state ?? null,
      })),
    });
    const currentKeys = new Set(work.current.map(({ task }) => taskIdentityKey({ task })));
    const all = byProvider({ tasks: distinctTasks({ tasks }) });
    const current = all.filter(({ task }) => currentKeys.has(taskIdentityKey({ task })));
    const earlier = all.filter(({ task }) => !currentKeys.has(taskIdentityKey({ task })));
    return { tasks, issues, current, earlier, count: issues.length + all.length };
  }, [branchPrs, currentBranch, currentProjectId, externalTasks, groups, linkedIssues, mr]);
};
