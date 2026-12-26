import type { ConnectRight } from '../connectRight';

type Props = {
  readonly rights: ReadonlyArray<ConnectRight>;
};

export const ConnectRights = ({ rights }: Props) => (
  <dl className="flex min-w-0 flex-col gap-1">
    {rights.map((right) => (
      <div key={right.id} className="flex min-w-0 flex-wrap gap-x-tight text-meta">
        <dt className="shrink-0 font-mono text-foreground">{right.id}</dt>
        <dd className="min-w-0 text-muted-foreground">{right.why}</dd>
      </div>
    ))}
  </dl>
);
