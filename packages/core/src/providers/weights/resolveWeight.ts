import type { EffortLevel, ProviderId } from '@goodboy/types';
import type { WeightClass } from '@goodboy/types/weights';
import { bestCandidate } from '../candidates/bestCandidate';
import { buildCandidates } from '../candidates/buildCandidates';
import type { Candidate, CandidateInputs, CandidateList, CandidateNeed } from '../candidates/types';
import { offerNearestWeight } from './offerNearestWeight';

export type WeightResolution =
  | Readonly<{
      kind: 'picked';
      weight: WeightClass;
      provider: ProviderId;
      model: string;
      effort: EffortLevel | null;
      effortAsked: EffortLevel | null;
      isEffortClamped: boolean;
      candidate: Candidate;
      list: CandidateList;
    }>
  | Readonly<{
      kind: 'refused';
      weight: WeightClass;
      offer: WeightClass | null;
      list: CandidateList;
    }>;

type Params = {
  readonly inputs: CandidateInputs;
  readonly need: Omit<CandidateNeed, 'weight' | 'size'>;
  readonly weight: WeightClass;
  readonly effort?: EffortLevel | null;
  readonly batch?: ReadonlyArray<ProviderId>;
};

export const resolveWeight = ({
  inputs,
  need,
  weight,
  effort = null,
  batch = [],
}: Params): WeightResolution => {
  const weighted: CandidateNeed = { ...need, size: null, weight, effort };
  const list = buildCandidates({ inputs, need: weighted });
  const candidate = bestCandidate({ list, batch });
  if (candidate === null) {
    return {
      kind: 'refused',
      weight,
      offer: offerNearestWeight({ inputs, need: weighted, weight }),
      list,
    };
  }
  return {
    kind: 'picked',
    weight,
    provider: candidate.provider,
    model: candidate.model,
    effort: candidate.effort,
    effortAsked: candidate.effortAsked ?? null,
    isEffortClamped: candidate.isEffortClamped === true,
    candidate,
    list,
  };
};
