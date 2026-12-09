import type { ModelWeightOverrides } from '@goodboy/core/providers';
import type { AgentRole, ProviderId, StepSize } from '@goodboy/types';
import type { WeightClass } from '@goodboy/types/weights';
import { weightOfPin } from './weightOfPin';
import { weightOfRole } from './weightOfRole';
import { weightOfStepSize } from './weightOfStepSize';

export type StepWeightSource = 'step' | 'pin' | 'role';

export type StepWeight = Readonly<{
  weight: WeightClass;
  source: StepWeightSource;
}>;

type Params = {
  readonly role: AgentRole;
  readonly size: StepSize | null | undefined;
  readonly provider: ProviderId | '' | null | undefined;
  readonly model: string | null | undefined;
  readonly overrides?: ModelWeightOverrides | null;
};

export const stepWeightOf = ({
  role,
  size,
  provider,
  model,
  overrides = null,
}: Params): StepWeight => {
  const sized = weightOfStepSize({ size });
  if (sized !== null) {
    return { weight: sized, source: 'step' };
  }
  const pinned = weightOfPin({ provider, model, overrides });
  if (pinned !== null) {
    return { weight: pinned, source: 'pin' };
  }
  return { weight: weightOfRole({ role }), source: 'role' };
};
