import { ICON_SIZE } from '@goodboy/ui';
import { ProviderGlyph } from '../../../shared/components/RoutingPicker/ProviderGlyph';
import type { ProviderOutage } from '../../../store/slices/providerLimits/providerOutageOf';
import { formatLimitReset } from '../../providers/limits/formatLimitReset';
import { PROVIDER_LABEL } from '../../providers/providerLabel';
import { openConnections } from '../openConnections';
import { HomeRow } from './HomeRow';

type Props = {
  readonly outage: ProviderOutage;
  readonly now: number;
};

export const OutageRow = ({ outage: { cause, providerId }, now }: Props) => {
  const label = PROVIDER_LABEL[providerId];
  const back =
    cause.kind === 'usage_limit' && cause.resetAtMs !== undefined
      ? formatLimitReset({ iso: new Date(cause.resetAtMs).toISOString(), nowMs: now })
      : cause.kind === 'authentication'
        ? 'Signed out'
        : 'No time given';
  return (
    <HomeRow
      lead={<ProviderGlyph id={providerId} size={ICON_SIZE.control} />}
      title={label}
      label={`${label}, ${back}. Open Accounts`}
      onOpen={openConnections}
      aside={back}
    />
  );
};
