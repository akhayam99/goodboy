import type { ModelCostTier } from '@goodboy/types';
import { getModelDescriptor } from '@goodboy/core/providers';
import { modelTier } from '../../chat/utils/chat-constants';

type Params = {
  readonly model: string;
};

const TIER_INDEX: Readonly<Record<ModelCostTier, number>> = { cheap: 0, mid: 1, expensive: 2 };
const TIER_STEP = 1000;

export const modelRankOf = ({ model }: Params): number =>
  TIER_INDEX[modelTier(model)] * TIER_STEP + (getModelDescriptor({ id: model })?.weight ?? 0);
