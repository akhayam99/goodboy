import type { LimitsChip } from '@goodboy/core/providers';
import { ICON_SIZE, UsageGauge, type UsageGaugeTone } from '@goodboy/ui';
import { windowTone } from '../../../../features/providers/limits/windowTone';
import { ProviderMark } from './ProviderMark';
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

const fractionOf = ({ chip }: ToneParams): number | null => {
  if (chip.state === 'out') {
    return 1;
  }
  return chip.state === 'none' ? null : chip.usedFraction;
};

export const ProviderGauge = ({ chip, nowMs }: Props) => (
  <UsageGauge
    label={usageRingLabelOf({ chip, nowMs })}
    fraction={fractionOf({ chip })}
    tone={gaugeToneOf({ chip })}
    isStale={chip.isStale}
    dataKey={chip.providerId}
  >
    <ProviderMark id={chip.providerId} size={ICON_SIZE.row} />
  </UsageGauge>
);
