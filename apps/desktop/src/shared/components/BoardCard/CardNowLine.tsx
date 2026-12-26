import type { ReactNode } from 'react';
import { StatusDot, type Tone } from '@goodboy/ui';

type Props = {
  readonly tone: Tone | null;
  readonly children: ReactNode;
  readonly isLive?: boolean;
  readonly side?: ReactNode;
};

export const CardNowLine = ({ tone, children, isLive = false, side = null }: Props) => (
  <span
    data-slot="card-now"
    data-tone={tone ?? undefined}
    className="flex min-w-0 items-start gap-tight text-meta tabular-nums text-muted-foreground"
  >
    {tone === null ? null : (
      <span className="flex h-4 shrink-0 items-center">
        <StatusDot tone={tone} size="sm" pulsing={isLive} />
      </span>
    )}
    <span className="flex min-w-0 flex-1">{children}</span>
    {side}
  </span>
);
