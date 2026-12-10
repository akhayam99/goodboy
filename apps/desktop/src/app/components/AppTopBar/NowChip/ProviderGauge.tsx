import type { LimitsChip } from '@goodboy/core/providers';
import { UsageGauge, type UsageGaugeTone } from '@goodboy/ui';
import { windowTone } from '../../../../features/providers/limits/windowTone';
import { formatLimitReset } from '../../../../features/providers/limits/formatLimitReset';
import { formatUsedPercent } from '../../../../features/providers/limits/formatUsedPercent';
import { PROVIDER_LABEL } from '../../../../features/providers/providerLabel';
import { usageRingLabelOf } from './usageRingLabelOf';

type Props = {
  readonly chip: LimitsChip;
  readonly nowMs: number;
};

type ToneParams = {
  readonly chip: LimitsChip;
};

const gaugeToneOf = ({ chip }: ToneParams): UsageGaugeTone => {
  if (chip.state === 'out') {
    return 'danger';
  }
  return chip.window === null ? 'neutral' : windowTone({ window: chip.window });
};

const valueOf = ({ chip }: ToneParams): string => {
  if (chip.state === 'out') {
    return 'out';
  }
  if (chip.state === 'reset') {
    return 'reset';
  }
  return chip.usedFraction === null ? '0%' : formatUsedPercent({ usedFraction: chip.usedFraction });
};

export const ProviderGauge = ({ chip, nowMs }: Props) => {
  const back =
    chip.state === 'out' && chip.resetsAt !== null
      ? `until ${formatLimitReset({ iso: chip.resetsAt, nowMs })}`
      : null;
  return (
    <UsageGauge
      label={usageRingLabelOf({ chip, nowMs })}
      fraction={chip.state === 'out' ? 1 : chip.usedFraction}
      tone={gaugeToneOf({ chip })}
      name={PROVIDER_LABEL[chip.providerId]}
      value={valueOf({ chip })}
      note={back}
      isStale={chip.isStale}
      dataKey={chip.providerId}
    />
  );
};
