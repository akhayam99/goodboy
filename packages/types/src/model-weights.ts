export const MODEL_WEIGHT_VALUES = ['heavy', 'standard', 'light'] as const;

export type ModelWeightValue = (typeof MODEL_WEIGHT_VALUES)[number];

export type ModelWeights = Readonly<Record<string, ModelWeightValue>>;
