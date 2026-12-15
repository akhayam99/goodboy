import type { StepStatus } from '../commands/plan';

type Params = {
  readonly status: StepStatus;
};

export type StepLook = {
  readonly word: string;
  readonly className: string;
};

const STEP_LOOKS = {
  waiting: { word: 'Waiting', className: 'text-faint-foreground' },
  running: { word: 'Running', className: 'text-foreground' },
  done: { word: 'Done', className: 'text-muted-foreground' },
  needs: { word: 'Needs you', className: 'text-warning' },
  failed: { word: 'Failed', className: 'text-danger' },
  skipped: { word: 'Skipped', className: 'text-faint-foreground' },
  undone: { word: 'Undone', className: 'text-faint-foreground' },
} as const satisfies Record<StepStatus, StepLook>;

export const stepLookOf = ({ status }: Params): StepLook => STEP_LOOKS[status];
