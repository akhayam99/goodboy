import type { EffortLevel, ProviderId } from '@goodboy/types';
import type { WeightClass } from '@goodboy/types/weights';
import { clampEffort } from '../clampEffort';
import { modelEffortLevels } from '../clampEffortForModel';
import { defaultEffortForWeight } from './defaultEffortForWeight';

export type WeightEffort = Readonly<{
  effort: EffortLevel | null;
  asked: EffortLevel | null;
  isDefault: boolean;
  isClamped: boolean;
}>;

type Params = {
  readonly provider: ProviderId;
  readonly model: string;
  readonly weight: WeightClass;
  readonly asked?: EffortLevel | null;
};

export const resolveWeightEffort = ({
  provider,
  model,
  weight,
  asked = null,
}: Params): WeightEffort => {
  const wanted = asked ?? defaultEffortForWeight({ weight, provider });
  const levels = modelEffortLevels({ model, provider });
  const effort = levels === null ? null : clampEffort({ requested: wanted, available: levels });
  return {
    effort,
    asked,
    isDefault: asked === null,
    isClamped: asked !== null && effort !== asked,
  };
};
