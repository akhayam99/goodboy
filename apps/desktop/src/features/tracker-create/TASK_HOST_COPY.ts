import type { TaskHostId } from './trackerCreateTypes';

type HostCopy = {
  readonly label: string;
  readonly place: string;
};

export const TASK_HOST_COPY = {
  linear: { label: 'Linear', place: 'Team' },
  jira: { label: 'Jira', place: 'Project' },
  gitlab: { label: 'GitLab', place: 'Project' },
  github: { label: 'GitHub', place: 'Repository' },
} as const satisfies Record<TaskHostId, HostCopy>;
