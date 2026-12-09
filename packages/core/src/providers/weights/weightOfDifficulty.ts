import type { WorkflowTaskDifficulty } from '@goodboy/types';
import type { WeightClass } from '@goodboy/types/weights';

const WEIGHT_OF_DIFFICULTY: Readonly<Record<WorkflowTaskDifficulty, WeightClass | null>> = {
  light: 'light',
  standard: 'standard',
  heavy: 'heavy',
  unknown: null,
};

type Params = {
  readonly difficulty: WorkflowTaskDifficulty | null | undefined;
};

export const weightOfDifficulty = ({ difficulty }: Params): WeightClass | null =>
  difficulty == null ? null : WEIGHT_OF_DIFFICULTY[difficulty];
