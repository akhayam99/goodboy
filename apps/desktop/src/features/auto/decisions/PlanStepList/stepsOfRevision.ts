import type { ArtifactRevision } from '@goodboy/db';
import type { PlanStep } from './planStep';

type Params = {
  readonly revision: ArtifactRevision | null;
};

type ValueParams = {
  readonly value: unknown;
};

const storedStepsOf = ({ value }: ValueParams): ReadonlyArray<PlanStep> => {
  if (typeof value !== 'object' || value === null) {
    return [];
  }
  const id: unknown = Reflect.get(value, 'id');
  const title: unknown = Reflect.get(value, 'title');
  const instructions: unknown = Reflect.get(value, 'instructions');
  if (typeof title !== 'string' || typeof instructions !== 'string') {
    return [];
  }
  return [{ ...(typeof id === 'string' && { id }), title, instructions }];
};

export const stepsOfRevision = ({ revision }: Params): ReadonlyArray<PlanStep> => {
  const clusters = revision?.metadata['clusters'];
  return Array.isArray(clusters)
    ? clusters.flatMap((value: unknown) => storedStepsOf({ value }))
    : [];
};
