import { cn } from './cn';

type Step = 'xs' | 'sm';

type Params = {
  readonly isActive: boolean;
  readonly step: Step;
};

const TAB_CLASSES = {
  xs: 'h-6 px-2',
  sm: 'h-7 px-3',
} as const satisfies Record<Step, string>;

const LENS_BY_STEP = {
  xs: '',
  sm: 'material-lens',
} as const satisfies Record<Step, string>;

export const segmentTabClassName = ({ isActive, step }: Params): string =>
  cn(
    'relative flex items-center justify-center gap-2 rounded-full border border-transparent text-meta motion-safe:transition-colors',
    TAB_CLASSES[step],
    isActive
      ? cn(LENS_BY_STEP[step], 'border-border bg-segment-active text-foreground')
      : 'text-muted-foreground hover:bg-hover hover:text-foreground',
  );
