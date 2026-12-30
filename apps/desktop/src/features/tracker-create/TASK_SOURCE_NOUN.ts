import type { TaskSourceKind } from './trackerCreateTypes';

export const TASK_SOURCE_NOUN = {
  slack: 'thread',
  mail: 'mail',
} as const satisfies Record<TaskSourceKind, string>;
