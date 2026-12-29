import type { ComponentType } from 'react';
import { WORKSPACE_TASKS } from '../../u25/c12/tasksSeed';
import { TasksStage } from '../../u25/c12/TasksStage';
import { TIDY_TASKS } from './tidySeed';

const FAILURES = { sentry: 'The token was refused (401).' };

export const TASKS_TIDY_SCENES: Readonly<Record<string, ComponentType>> = {
  'tasks-tidy': () => <TasksStage records={TIDY_TASKS.mixed} scope="all" groupBy="people" />,
  'tasks-tidy-old-open': () => (
    <TasksStage records={TIDY_TASKS.mixed} scope="all" groupBy="people" isOldOpen />
  ),
  'tasks-tidy-nothing-old': () => (
    <TasksStage records={TIDY_TASKS.recent} scope="all" groupBy="people" />
  ),
  'tasks-tidy-all-old': () => <TasksStage records={TIDY_TASKS.old} scope="all" groupBy="people" />,
  'tasks-tidy-no-priority': () => (
    <TasksStage records={TIDY_TASKS.bare} scope="all" groupBy="people" />
  ),
  'tasks-tidy-long': () => <TasksStage records={TIDY_TASKS.long} scope="all" groupBy="people" />,
  'tasks-tidy-many': () => <TasksStage records={WORKSPACE_TASKS} scope="all" groupBy="people" />,
  'tasks-tidy-none': () => <TasksStage records={TIDY_TASKS.none} scope="all" groupBy="people" />,
  'tasks-tidy-failed': () => (
    <TasksStage records={TIDY_TASKS.mixed} scope="all" groupBy="people" failures={FAILURES} />
  ),
};
