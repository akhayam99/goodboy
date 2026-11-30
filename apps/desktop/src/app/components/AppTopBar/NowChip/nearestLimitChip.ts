import type { LimitsChip } from '@goodboy/core/providers';

type Params = {
  readonly chips: ReadonlyArray<LimitsChip>;
};

export const nearestLimitChip = ({ chips }: Params): LimitsChip | null =>
  chips.reduce<LimitsChip | null>((nearest, chip) => {
    if (chip.usedFraction === null) {
      return nearest;
    }
    if (nearest === null || nearest.usedFraction === null) {
      return chip;
    }
    return chip.usedFraction > nearest.usedFraction ? chip : nearest;
  }, null);
