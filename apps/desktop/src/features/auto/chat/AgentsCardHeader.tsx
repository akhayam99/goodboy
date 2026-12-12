import type { ReactNode } from 'react';

type Props = {
  readonly name: string;
  readonly meta?: string;
  readonly counts: string;
  readonly total: string;
  readonly providers?: ReactNode;
  readonly status?: ReactNode;
};

export const AgentsCardHeader = ({
  name,
  meta = '',
  counts,
  total,
  providers = null,
  status = null,
}: Props) => (
  <div data-agents-card-head className="flex min-w-0 items-center gap-tight p-tight">
    <span className="text-ui text-strong text-foreground">{name}</span>
    {meta === '' ? null : <span className="shrink-0 text-meta text-faint-foreground">{meta}</span>}
    {providers}
    <span className="min-w-0 truncate text-meta text-muted-foreground">{counts}</span>
    <span className="flex-1" />
    <span className="shrink-0 text-meta tabular-nums text-muted-foreground">{total}</span>
    {status}
  </div>
);
