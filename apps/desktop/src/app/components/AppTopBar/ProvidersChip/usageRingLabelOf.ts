import type { LimitsChip } from '@goodboy/core/providers';
import { formatLimitReset } from '../../../../features/providers/limits/formatLimitReset';
import { formatUsedPercent } from '../../../../features/providers/limits/formatUsedPercent';
import { NO_USAGE_TEXT } from '../../../../features/providers/limits/noUsageText';
import { PROVIDER_LABEL } from '../../../../features/providers/providerLabel';

type Params = {
  readonly chip: LimitsChip;
  readonly nowMs: number;
};

export const usageRingLabelOf = ({ chip, nowMs }: Params): string => {
  const name = PROVIDER_LABEL[chip.providerId];
  const back = chip.resetsAt === null ? '' : formatLimitReset({ iso: chip.resetsAt, nowMs });
  if (chip.state === 'none') {
    return `${name}, ${NO_USAGE_TEXT.toLowerCase()}`;
  }
  if (chip.state === 'out') {
    return back === '' ? `${name} out` : `${name} out until ${back}`;
  }
  if (chip.state === 'reset') {
    return `${name} reset`;
  }
  if (chip.usedFraction === null) {
    return `${name} no usage yet`;
  }
  const used = `${name} ${formatUsedPercent({ usedFraction: chip.usedFraction })} used`;
  return back === '' ? used : `${used}, resets ${back}`;
};
