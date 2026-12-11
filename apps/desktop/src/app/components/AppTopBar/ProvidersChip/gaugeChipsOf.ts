import type { LimitsChip } from '@goodboy/core/providers';

type Params = {
  readonly chips: ReadonlyArray<LimitsChip>;
};

type GaugeChips = {
  readonly shown: ReadonlyArray<LimitsChip>;
  readonly hiddenCount: number;
};

const GAUGE_LIMIT = 6;

export const gaugeChipsOf = ({ chips }: Params): GaugeChips => {
  if (chips.length <= GAUGE_LIMIT) {
    return { shown: chips, hiddenCount: 0 };
  }
  const ranked = [
    ...chips.filter((chip) => chip.state === 'out'),
    ...chips.filter((chip) => chip.state !== 'out'),
  ].slice(0, GAUGE_LIMIT);
  const kept = new Set(ranked.map((chip) => chip.providerId));
  return {
    shown: chips.filter((chip) => kept.has(chip.providerId)),
    hiddenCount: chips.length - GAUGE_LIMIT,
  };
};
