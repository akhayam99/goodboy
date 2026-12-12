import type { ReactNode } from 'react';
import { cn } from '../cn';
import { Ring } from './Ring';
import { Tooltip } from './Tooltip';

export type UsageGaugeTone = 'neutral' | 'warning' | 'danger';

export type UsageGaugeProps = {
  readonly label: string;
  readonly fraction: number | null;
  readonly tone: UsageGaugeTone;
  readonly children: ReactNode;
  readonly isStale?: boolean;
  readonly dataKey?: string;
  readonly className?: string;
};

export const UsageGauge = ({
  label,
  fraction,
  tone,
  children,
  isStale = false,
  dataKey,
  className,
}: UsageGaugeProps) => (
  <Tooltip content={label}>
    <span
      role="img"
      aria-label={label}
      data-usage-gauge={dataKey}
      data-usage-ring={fraction === null ? 'empty' : 'filled'}
      data-tone={tone}
      className={cn('flex shrink-0', className)}
    >
      <Ring fraction={fraction} tone={tone} isStale={isStale}>
        {children}
      </Ring>
    </span>
  </Tooltip>
);
