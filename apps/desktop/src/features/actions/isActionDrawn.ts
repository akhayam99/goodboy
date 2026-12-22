import type { FactReads } from '../../shared/lib/factRead';
import { readStateOf } from './readStateOf';
import type { ActionDefinition, ActionViewing } from './types';

type Params<F> = {
  readonly definition: ActionDefinition<F>;
  readonly facts: F;
  readonly viewing: ActionViewing | null;
  readonly reads: FactReads;
};

export const isActionDrawn = <F>({ definition, facts, viewing, reads }: Params<F>): boolean => {
  if (readStateOf({ needs: definition.readNeeds, reads }) !== 'ready') {
    return false;
  }
  return definition.when({ facts, viewing });
};
