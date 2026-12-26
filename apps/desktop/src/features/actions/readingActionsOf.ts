import type { FactReads } from '../../shared/lib/factRead';
import { readStateOf } from './readStateOf';
import type { ActionDefinition, ReadingAction } from './types';

type Params<F> = {
  readonly definitions: ReadonlyArray<ActionDefinition<F>>;
  readonly reads: FactReads;
};

export const readingActionsOf = <F>({
  definitions,
  reads,
}: Params<F>): ReadonlyArray<ReadingAction> =>
  definitions
    .filter((definition) => readStateOf({ needs: definition.readNeeds, reads }) === 'waiting')
    .map((definition) => ({
      id: definition.id,
      placement: typeof definition.placement === 'string' ? definition.placement : 'everywhere',
      group: definition.group,
      slot: definition.readingSlot ?? 'menu',
    }));
