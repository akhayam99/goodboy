import type { ReactNode } from 'react';

type Props = {
  readonly filters?: ReactNode;
  readonly action?: ReactNode;
};

export const ListToolbar = ({ filters, action }: Props) => (
  <div
    data-slot="list-toolbar"
    className="flex min-h-7 min-w-0 items-center justify-between gap-tight"
  >
    <div className="flex min-w-0 flex-1 flex-wrap items-center gap-tight">{filters}</div>
    {action == null ? null : (
      <div data-slot="list-toolbar-action" className="flex shrink-0 items-center">
        {action}
      </div>
    )}
  </div>
);
