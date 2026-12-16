import { DESTINATIONS } from '../../../shared/navigation/destinations';
import type { PageDestinationId } from '../../../shared/navigation/destinations';

export type OpenablePlaceId = PageDestinationId | 'home' | 'board';

export const OPENABLE_PLACE_IDS: ReadonlyArray<OpenablePlaceId> = DESTINATIONS.flatMap(({ id }) =>
  id === 'terminal' || id === 'browser' || id === 'monitoring' ? [] : [id],
);
