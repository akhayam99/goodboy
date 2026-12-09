import type { WeightClass } from '@goodboy/types/weights';
import { bestCandidate } from '../candidates/bestCandidate';
import { buildCandidates } from '../candidates/buildCandidates';
import type { CandidateInputs, CandidateNeed } from '../candidates/types';
import { NEAREST_WEIGHTS } from './nearestWeights';

type Params = {
  readonly inputs: CandidateInputs;
  readonly need: CandidateNeed;
  readonly weight: WeightClass;
};

export const offerNearestWeight = ({ inputs, need, weight }: Params): WeightClass | null =>
  NEAREST_WEIGHTS[weight].find(
    (other) =>
      bestCandidate({ list: buildCandidates({ inputs, need: { ...need, weight: other } }) }) !==
      null,
  ) ?? null;
