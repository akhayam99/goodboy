import type { ReactNode } from 'react';
import { cn } from '../../cn';
import { Square, SquareCheck, SquareMinus, type IconGlyph } from '../../icons';
import { ICON_SIZE } from '../../iconSize';
import type { TaskState } from './parseMarkdown';

const TASK_ICON: Record<TaskState, IconGlyph> = {
  open: Square,
  done: SquareCheck,
  partial: SquareMinus,
};

const TASK_LABEL: Record<TaskState, string> = {
  open: 'open task',
  done: 'done task',
  partial: 'partly done task',
};

const TASK_ICON_CLASS: Record<TaskState, string> = {
  open: 'text-muted-foreground',
  done: 'text-success',
  partial: 'text-warning',
};

type TaskMarkParams = {
  readonly task: TaskState;
};

export const renderTaskMark = ({ task }: TaskMarkParams): ReactNode => {
  const Icon = TASK_ICON[task];
  return (
    <Icon
      size={ICON_SIZE.row}
      role="img"
      aria-label={TASK_LABEL[task]}
      data-block="task-mark"
      className={cn('absolute -left-5 top-[0.3em]', TASK_ICON_CLASS[task])}
    />
  );
};
