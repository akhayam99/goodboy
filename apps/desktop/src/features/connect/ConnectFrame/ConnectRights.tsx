import { CopyButton, ICON_SIZE } from '@goodboy/ui';
import type { ConnectRight } from '../connectRight';

type Props = {
  readonly rights: ReadonlyArray<ConnectRight>;
  readonly canCopy?: boolean;
};

export const ConnectRights = ({ rights, canCopy = false }: Props) => (
  <dl className="flex min-w-0 flex-col gap-1">
    {rights.map((right) => (
      <div key={right.id} className="flex min-w-0 flex-wrap items-center gap-x-tight text-meta">
        <dt className="flex shrink-0 items-center gap-1 font-mono text-foreground">
          {right.id}
          {canCopy ? (
            <CopyButton
              value={right.id}
              label={`Copy ${right.id}`}
              presentation="icon"
              size={ICON_SIZE.row}
              tone="faint"
            />
          ) : null}
        </dt>
        <dd className="min-w-0 text-muted-foreground">{right.why}</dd>
      </div>
    ))}
  </dl>
);
