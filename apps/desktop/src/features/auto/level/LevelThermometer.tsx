import { cn } from '@goodboy/ui';
import type { AutoLevel } from '@goodboy/core/auto';

type Props = {
  readonly level: AutoLevel;
};

const STEPS = [
  { step: 1, height: 'h-1' },
  { step: 2, height: 'h-1.5' },
  { step: 3, height: 'h-2' },
  { step: 4, height: 'h-2.5' },
  { step: 5, height: 'h-3.5' },
] as const;

export const LevelThermometer = ({ level }: Props) => (
  <span aria-hidden className="flex h-3.5 items-end gap-px">
    {STEPS.map(({ step, height }) => (
      <span
        key={step}
        className={cn('w-0.5 rounded-full', height, step <= level ? 'bg-foreground' : 'bg-border')}
      />
    ))}
  </span>
);
