import { TaskSheetScene } from './TaskSheetScene';

export const TASK_CREATE_SHEET_SCENES = {
  'task-one-host': () => <TaskSheetScene variant="one" />,
  'task-hosts': () => <TaskSheetScene variant="hosts" />,
  'task-many-teams': () => <TaskSheetScene variant="many" />,
  'task-no-host': () => <TaskSheetScene variant="none" />,
  'task-slow': () => <TaskSheetScene variant="slow" />,
  'task-lost': () => <TaskSheetScene variant="lost" />,
  'task-known': () => <TaskSheetScene variant="known" />,
  'task-long-title': () => <TaskSheetScene variant="long" />,
  'task-read-only': () => <TaskSheetScene variant="read-only" />,
  'task-needs': () => <TaskSheetScene variant="needs" />,
  'task-failed': () => <TaskSheetScene variant="failed" />,
  'task-made': () => <TaskSheetScene variant="made" />,
  'task-made-nobody': () => <TaskSheetScene variant="made-nobody" />,
  'task-public': () => <TaskSheetScene variant="public" />,
};
