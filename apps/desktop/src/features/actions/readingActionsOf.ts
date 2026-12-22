import type { FactRead } from '../../shared/lib/factRead';
import type { ActionDefinition, ReadingAction } from './types';

type Params<F> = {
  readonly definitions: ReadonlyArray<ActionDefinition<F>>;
  readonly read: FactRead;
};

export const readingActionsOf = <F>({
  definitions,
  read,
}: Params<F>): ReadonlyArray<ReadingAction> => {
  if (read !== 'reading') {
    return [];
  }
  return definitions
    .filter((definition) => definition.isReadNeeded === true)
    .map((definition) => ({
      id: definition.id,
      group: definition.group,
      slot: definition.readingSlot ?? 'menu',
    }));
};
