import type { WeightClass } from '@goodboy/types/weights';

export const WEIGHT_COPY: Readonly<Record<WeightClass, { label: string; job: string }>> = {
  heavy: { label: 'Heavy', job: 'Hard design, tangled bugs, reviews' },
  standard: { label: 'Standard', job: 'Most building and testing' },
  light: { label: 'Light', job: 'Reading, docs, small edits' },
};
