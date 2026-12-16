import type { ReactNode } from 'react';

export type SpineTrailProps = {
  readonly action?: ReactNode;
  readonly verbs?: ReactNode;
};

export const SpineTrail = ({ action = null, verbs = null }: SpineTrailProps) => (
  <span data-spine-action="" className="flex shrink-0 items-center justify-end gap-tight">
    {action}
    {verbs === null ? null : (
      <span data-spine-verbs="" className="flex items-center gap-tight">
        {verbs}
      </span>
    )}
  </span>
);
