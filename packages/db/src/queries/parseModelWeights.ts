import { MODEL_WEIGHT_VALUES, type ModelWeights, type ModelWeightValue } from '@goodboy/types';

type ParseParams = {
  readonly value: unknown;
};

export const parseModelWeights = ({ value }: ParseParams): ModelWeights | null => {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    return null;
  }
  const kept: Record<string, ModelWeightValue> = {};
  for (const [modelId, stored] of Object.entries(value)) {
    const weight = MODEL_WEIGHT_VALUES.find((known) => known === stored);
    if (modelId !== '' && weight !== undefined) {
      kept[modelId] = weight;
    }
  }
  return Object.keys(kept).length === 0 ? null : kept;
};
