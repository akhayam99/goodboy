import { TasksScene } from './c12/TasksScene';

export const U25_C12_TASK_SCENES = {
  'c12-tasks-all': () => <TasksScene state="all" />,
  'c12-issue-pane': () => <TasksScene state="issue-pane" />,
  'c12-issue-edit': () => <TasksScene state="issue-edit" />,
  'c12-issue-sentry': () => <TasksScene state="issue-sentry" />,
  'c12-issue-full': () => <TasksScene state="issue-full" />,
};
