import type { StagePlaceId } from '../../store/slices/shellStage/stagePlaceIds';
import { destinationOf } from './destinationOf';
import type { DestinationId } from './destinations';

type Params = {
  readonly placeId: StagePlaceId;
};

const DESTINATIONS = {
  '@board': 'board',
  '@inbox': 'inbox',
  '@chat': 'chat',
  '@mail': 'mail',
  '@team': 'team',
  '@calendar': 'calendar',
} as const satisfies Record<StagePlaceId, DestinationId>;

export const stagePlaceTitleOf = ({ placeId }: Params): string =>
  destinationOf({ id: DESTINATIONS[placeId] }).label;
