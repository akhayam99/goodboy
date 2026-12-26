export type AgentsGroupHeadFacts = Readonly<{
  name: string;
  where: string;
  counts: string;
}>;

export const AgentsGroupHead = ({ name, where, counts }: AgentsGroupHeadFacts) => (
  <div data-agents-group-head="" className="flex min-w-0 items-baseline gap-x-tight">
    <span className="shrink-0 text-ui text-strong text-foreground">{name}</span>
    <span className="min-w-0 flex-1 truncate text-meta text-muted-foreground @max-[480px]/agents:invisible">
      {where}
    </span>
    <span className="shrink-0 text-meta tabular-nums text-faint-foreground">{counts}</span>
  </div>
);
