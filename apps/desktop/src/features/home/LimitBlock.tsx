import { Button, ICON_SIZE } from '@goodboy/ui';
import type { ProviderOutage } from '../../store/slices/providerLimits/providerOutageOf';
import { ProviderGlyph } from '../../shared/components/RoutingPicker/ProviderGlyph';
import { formatLimitReset } from '../providers/limits/formatLimitReset';
import { PROVIDER_LABEL } from '../providers/providerLabel';
import { openConnections } from './openConnections';

type Props = {
  readonly outages: ReadonlyArray<ProviderOutage>;
  readonly now: number;
};

type OutageParams = {
  readonly outage: ProviderOutage;
};

const backAtOf = ({ outage: { cause } }: OutageParams): number =>
  cause.kind === 'usage_limit' && cause.resetAtMs !== undefined
    ? cause.resetAtMs
    : Number.MAX_SAFE_INTEGER;

export const LimitBlock = ({ outages, now }: Props) => {
  const sorted = [...outages].sort(
    (left, right) => backAtOf({ outage: left }) - backAtOf({ outage: right }),
  );
  return (
    <div data-home-limit="" className="flex min-w-0 flex-col gap-default">
      <p className="text-heading text-foreground">Every account is at its limit</p>
      <ul aria-label="When each account is back" className="flex min-w-0 flex-col gap-tight">
        {sorted.map((outage) => {
          const { cause, providerId } = outage;
          return (
            <li key={providerId} className="flex min-w-0 items-center gap-tight text-ui">
              <ProviderGlyph id={providerId} size={ICON_SIZE.control} />
              <span className="min-w-0 flex-1 truncate">{PROVIDER_LABEL[providerId]}</span>
              <span className="shrink-0 tabular-nums text-muted-foreground">
                {cause.kind === 'usage_limit' && cause.resetAtMs !== undefined
                  ? formatLimitReset({ iso: new Date(cause.resetAtMs).toISOString(), nowMs: now })
                  : cause.kind === 'authentication'
                    ? 'Signed out'
                    : 'No time given'}
              </span>
            </li>
          );
        })}
      </ul>
      <span className="flex">
        <Button size="sm" variant="secondary" onClick={openConnections}>
          Add another account
        </Button>
      </span>
    </div>
  );
};
