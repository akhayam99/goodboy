import type { WeightClass } from '@goodboy/types/weights';

export type RunWeightChoice = WeightClass | 'auto';

type WeightParams = {
  readonly weight: RunWeightChoice;
};

type RefusedParams = {
  readonly weight: WeightClass;
  readonly offer: WeightClass | null;
};

type NowParams = {
  readonly summary: string;
};

export const RUN_WEIGHT_LABEL: Readonly<Record<RunWeightChoice, string>> = {
  auto: 'Auto',
  light: 'Light',
  standard: 'Standard',
  heavy: 'Heavy',
};

const MEANING: Readonly<Record<RunWeightChoice, string>> = {
  auto: 'The Lead decides the weight, agent by agent.',
  light: 'Quick and cheap. Lookups, small edits and summaries.',
  standard: 'Balanced. Most day to day work.',
  heavy: 'The strongest models. Hard bugs, large diffs and careful planning.',
};

export const RUN_WEIGHT_COPY = {
  label: 'Model',
  group: 'Model weight',
  title: 'Model for this run',
  reader: 'Pick how heavy the Lead should be. Auto lets the Lead decide.',
  meaningOf: ({ weight }: WeightParams): string => MEANING[weight],
  autoNow: ({ summary }: NowParams) => `Starts on ${summary}.`,
  pickedNow: ({ summary }: NowParams) => `Runs on ${summary}.`,
  refused: ({ weight, offer }: RefusedParams) =>
    offer === null
      ? `No ${weight} model can run right now.`
      : `No ${weight} model can run right now. ${RUN_WEIGHT_LABEL[offer]} can.`,
} as const;
