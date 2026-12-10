import type { LimitsChip } from '@goodboy/core/providers';

type Params = {
  readonly chips: ReadonlyArray<LimitsChip>;
};

type GaugeChips = {
  readonly shown: ReadonlyArray<LimitsChip>;
  readonly hiddenCount: number;
};

const GAUGE_LIMIT = 2;

type UsedParams = {
  readonly chip: LimitsChip;
};

const usedOf = ({ chip }: UsedParams): number =>
  chip.state === 'out' ? 1 : (chip.usedFraction ?? 0);

export const gaugeChipsOf = ({ chips }: Params): GaugeChips => {
  const readings = chips.filter((chip) => chip.state !== 'none');
  const busiest = new Set(
    [...readings]
      .sort((first, second) => usedOf({ chip: second }) - usedOf({ chip: first }))
      .slice(0, GAUGE_LIMIT)
      .map((chip) => chip.providerId),
  );
  return {
    shown: readings.filter((chip) => busiest.has(chip.providerId)),
    hiddenCount: Math.max(0, readings.length - GAUGE_LIMIT),
  };
};
