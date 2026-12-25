import type { StepStatus } from '../commands/plan';

type Params = {
  readonly status: StepStatus;
};

const STEP_WORDS = {
  waiting: 'Waiting',
  running: 'Running',
  done: 'Done',
  needs: 'Needs you',
  failed: 'Failed',
  skipped: 'Skipped',
  undone: 'Undone',
} as const satisfies Record<StepStatus, string>;

export const stepWordOf = ({ status }: Params): string => STEP_WORDS[status];
