import type { LimitsChip } from '@goodboy/core/providers';
import { formatLimitReset } from '../../../../features/providers/limits/formatLimitReset';
import { formatUsedPercent } from '../../../../features/providers/limits/formatUsedPercent';

type Params = {
  readonly chip: LimitsChip;
  readonly nowMs: number;
};

export const usageValueOf = ({ chip, nowMs }: Params): string => {
  if (chip.state === 'reset') {
    return 'reset';
  }
  if (chip.state === 'out') {
    const back =
      chip.resetsAt === null ? '' : ` until ${formatLimitReset({ iso: chip.resetsAt, nowMs })}`;
    return `out${back}`;
  }
  const used =
    chip.usedFraction === null ? '' : formatUsedPercent({ usedFraction: chip.usedFraction });
  const reset =
    chip.resetsAt === null ? '' : `resets ${formatLimitReset({ iso: chip.resetsAt, nowMs })}`;
  return [used, reset].filter((part) => part !== '').join(' · ');
};
