import type { ComponentType } from 'react';
import { TaskDragOverBranchScene } from './TaskDragOverBranchScene';

export const U24_TASK_DRAG_SCENES: Readonly<Record<string, ComponentType>> = {
  'taskdrag-overbranch': TaskDragOverBranchScene,
};
