import type { ReactNode } from 'react';

type Props = {
  readonly start: ReactNode;
  readonly end?: ReactNode;
};

export const ComposerFooterRow = ({ start, end }: Props) => (
  <div
    data-composer-footer-row=""
    className="flex min-h-8 min-w-0 flex-wrap items-center justify-between gap-tight px-3"
  >
    <div className="flex min-w-0 flex-wrap items-center gap-tight">{start}</div>
    {end === undefined ? null : (
      <div className="flex min-w-0 shrink-0 items-center gap-tight">{end}</div>
    )}
  </div>
);
