import { defaultEffortForWeight, resolveWeight } from '@goodboy/core/providers';
import type { WorkspaceId } from '@goodboy/types';
import type { WeightClass } from '@goodboy/types/weights';
import { useAppStore } from '../../../store';
import { selectCandidateInputs } from '../../../store/runtime/models/selectCandidateInputs';
import { KIND_TO_ROLE } from '../agent-kind';
import type { RunModelPin } from './runModelPin';
import { RUN_WEIGHT_COPY } from './runWeightCopy';

type Params = {
  readonly workspaceId: WorkspaceId;
  readonly weight: WeightClass;
};

export type RunWeightResolution =
  Readonly<{ kind: 'picked'; pin: RunModelPin }> | Readonly<{ kind: 'refused'; message: string }>;

export const resolveRunWeight = ({ workspaceId, weight }: Params): RunWeightResolution => {
  const inputs = selectCandidateInputs({
    state: useAppStore.getState(),
    workspaceId,
    nowMs: Date.now(),
    turns: [],
  });
  const resolution = resolveWeight({
    inputs,
    need: { role: KIND_TO_ROLE.auto, scope: 'helper' },
    weight,
  });
  if (resolution.kind === 'refused') {
    return {
      kind: 'refused',
      message: RUN_WEIGHT_COPY.refused({ weight, offer: resolution.offer }),
    };
  }
  return {
    kind: 'picked',
    pin: {
      provider: resolution.provider,
      model: resolution.model,
      effort:
        resolution.effort ?? defaultEffortForWeight({ weight, provider: resolution.provider }),
    },
  };
};
