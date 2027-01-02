import type { StagePlaceId } from '../../store/slices/shellStage/stagePlaceIds';
import type { PageDestinationId } from './destinations';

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
} as const satisfies Record<StagePlaceId, PageDestinationId | 'board'>;

export const stagePlaceDestinationOf = ({ placeId }: Params): (typeof DESTINATIONS)[StagePlaceId] =>
  DESTINATIONS[placeId];
