import type { ReactNode } from 'react';
import type { ProviderId } from '@goodboy/types';
import { ICON_SIZE, Tooltip, cn } from '@goodboy/ui';
import { ProviderGlyph } from './RoutingPicker/ProviderGlyph';

type Props = {
  readonly provider: ProviderId | null;
  readonly label: string;
  readonly hover: string;
  readonly time?: ReactNode;
  readonly className?: string;
};

export const AttributionLine = ({ provider, label, hover, time = null, className }: Props) => (
  <Tooltip content={hover}>
    <span
      data-attribution=""
      className={cn(
        'flex w-fit min-w-0 items-center gap-1 text-meta text-muted-foreground',
        className,
      )}
    >
      {provider === null ? null : <ProviderGlyph id={provider} size={ICON_SIZE.row} />}
      <span className="truncate">{label}</span>
      {time === null ? null : (
        <>
          <span aria-hidden>·</span>
          <span className="tabular-nums text-faint-foreground">{time}</span>
        </>
      )}
    </span>
  </Tooltip>
);
