import { WEIGHT_CLASSES, type ModelWeights, type WeightClass } from '@goodboy/types/weights';

type ParseParams = {
  readonly value: unknown;
};

export const parseModelWeights = ({ value }: ParseParams): ModelWeights | null => {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    return null;
  }
  const kept: Record<string, WeightClass> = {};
  for (const [modelId, stored] of Object.entries(value)) {
    const weight = WEIGHT_CLASSES.find((known) => known === stored);
    if (modelId !== '' && weight !== undefined) {
      kept[modelId] = weight;
    }
  }
  return Object.keys(kept).length === 0 ? null : kept;
};
