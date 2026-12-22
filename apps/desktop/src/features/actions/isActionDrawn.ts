import type { FactRead } from '../../shared/lib/factRead';
import type { ActionDefinition, ActionViewing } from './types';

type Params<F> = {
  readonly definition: ActionDefinition<F>;
  readonly facts: F;
  readonly viewing: ActionViewing | null;
  readonly read: FactRead;
};

export const isActionDrawn = <F>({ definition, facts, viewing, read }: Params<F>): boolean => {
  if (definition.isReadNeeded === true && read !== 'read') {
    return false;
  }
  return definition.when({ facts, viewing });
};
