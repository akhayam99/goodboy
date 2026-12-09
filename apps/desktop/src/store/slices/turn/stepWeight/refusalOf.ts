import type { WeightClass } from '@goodboy/types/weights';

type RefusalParams = {
  readonly weight: WeightClass;
  readonly offer: WeightClass | null;
};

export const refusalOf = ({ weight, offer }: RefusalParams): string =>
  offer === null
    ? `No ${weight} model can run this step now.`
    : `No ${weight} model can run this step now. A ${offer} model has room: change the weight of the step.`;
