import { cn } from '../../cn';
import { OptionalTooltip } from '../OptionalTooltip';
import { StatusDot } from '../StatusDot';
import type { WeekGridPhase } from './types';

type Props = {
  readonly label: string;
  readonly phase: WeekGridPhase;
  readonly className: string;
  readonly isLive: boolean;
};

export const WeekGridStateMark = ({ label, phase, className, isLive }: Props) => (
  <OptionalTooltip content={label} anchorClassName="shrink-0">
    <span
      role="img"
      aria-label={label}
      data-week-block-mark={phase}
      className={cn('flex size-4 shrink-0 items-center justify-center', className)}
    >
      <StatusDot tone="neutral" color="currentColor" size="sm" pulsing={isLive} />
    </span>
  </OptionalTooltip>
);
