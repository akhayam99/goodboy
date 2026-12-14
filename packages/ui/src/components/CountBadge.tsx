import { cn } from '../cn';
import { COUNT_BADGE_CORNER } from '../countBadgeCorner';
import { countTextOf } from '../countTextOf';
import { tintClasses } from '../tint';
import { StatusDot } from './StatusDot';

export type CountBadgeTone = 'neutral' | 'warning' | 'danger';

type Props = {
  readonly count: number;
  readonly tone?: CountBadgeTone;
  readonly placement?: 'inline' | 'corner';
  readonly label?: string;
  readonly isAnnounced?: boolean;
  readonly testId?: string;
  readonly className?: string;
};

export const CountBadge = ({
  count,
  tone = 'neutral',
  placement = 'inline',
  label,
  isAnnounced = true,
  testId,
  className,
}: Props) => {
  if (count <= 0) {
    return null;
  }
  const isCorner = placement === 'corner';
  return (
    <span
      {...(isAnnounced
        ? { role: 'img', 'aria-label': label ?? `${count} open` }
        : { 'aria-hidden': true })}
      data-count-badge={tone}
      data-placement={placement}
      data-testid={testId}
      className={cn(
        'inline-flex shrink-0 items-center gap-1 text-chip tabular-nums',
        tintClasses(tone).text,
        isCorner && COUNT_BADGE_CORNER.end,
        className,
      )}
    >
      <StatusDot tone={tone} size="sm" />
      {isCorner ? null : countTextOf({ count })}
    </span>
  );
};
