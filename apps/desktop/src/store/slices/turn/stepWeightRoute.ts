import { providerStanding, resolveWeight } from '@goodboy/core/providers';
import {
  isEffortLevel,
  type EffortLevel,
  type SessionId,
  type Step,
  type WeightClass,
  type WorkflowModelPick,
} from '@goodboy/types';
import { stepWeightOf } from '../../../features/workflows/engine/stepWeightOf';
import { readProviderAgentTurns } from '../../runtime/models/readProviderAgentTurns';
import { selectCandidateInputs } from '../../runtime/models/selectCandidateInputs';
import type { AppStore } from '../../store';

export type StepWeightRoute =
  | Readonly<{
      kind: 'ready';
      pick: WorkflowModelPick;
      weight: WeightClass | null;
    }>
  | Readonly<{ kind: 'refused'; message: string }>;

export type RoutedStep = Pick<
  Step,
  'role' | 'size' | 'providerOverride' | 'modelOverride' | 'effort'
>;

type Params = {
  readonly state: AppStore;
  readonly sessionId: SessionId;
  readonly step: RoutedStep;
  readonly decided: WorkflowModelPick | null;
};

type RefusalParams = {
  readonly weight: WeightClass;
  readonly offer: WeightClass | null;
};

const refusalOf = ({ weight, offer }: RefusalParams): string =>
  offer === null
    ? `No ${weight} model can run this step now.`
    : `No ${weight} model can run this step now. A ${offer} model has room: change the weight of the step.`;

export const stepWeightRoute = async ({
  state,
  sessionId,
  step,
  decided,
}: Params): Promise<StepWeightRoute> => {
  const nowMs = Date.now();
  const inputs = selectCandidateInputs({
    state,
    sessionId,
    nowMs,
    turns: await readProviderAgentTurns({ nowMs }),
  });
  if (decided !== null) {
    const standing = providerStanding({ provider: decided.provider, context: inputs });
    if (standing !== 'off' && standing !== 'not-connected') {
      return { kind: 'ready', pick: decided, weight: null };
    }
  }
  const { weight } = stepWeightOf({
    role: step.role ?? 'custom',
    size: step.size,
    provider: step.providerOverride,
    model: step.modelOverride,
    overrides: inputs.modelWeights ?? null,
  });
  const asked: EffortLevel | null =
    step.effort != null && isEffortLevel(step.effort) ? step.effort : null;
  const resolution = resolveWeight({
    inputs,
    need: { role: step.role ?? 'custom', scope: 'step' },
    weight,
    effort: asked,
  });
  if (resolution.kind === 'refused') {
    return { kind: 'refused', message: refusalOf({ weight, offer: resolution.offer }) };
  }
  return {
    kind: 'ready',
    pick: {
      provider: resolution.provider,
      model: resolution.model,
      effort: resolution.effort,
    },
    weight,
  };
};
