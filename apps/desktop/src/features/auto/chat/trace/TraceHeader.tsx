type Props = {
  readonly name: string;
  readonly counts: string;
  readonly total: string;
};

export const TraceHeader = ({ name, counts, total }: Props) => (
  <header className="flex min-w-0 items-baseline gap-tight">
    <span className="text-ui text-strong text-foreground">{name}</span>
    <span className="min-w-0 truncate text-meta text-muted-foreground">{counts}</span>
    <span className="flex-1" />
    <span className="shrink-0 text-meta tabular-nums text-muted-foreground">{total}</span>
  </header>
);
