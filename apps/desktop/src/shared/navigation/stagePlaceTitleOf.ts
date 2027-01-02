import type { StagePlaceId } from '../../store/slices/shellStage/stagePlaceIds';
import { destinationOf } from './destinationOf';
import { stagePlaceDestinationOf } from './stagePlaceDestinationOf';

type Params = {
  readonly placeId: StagePlaceId;
};

export const stagePlaceTitleOf = ({ placeId }: Params): string =>
  destinationOf({ id: stagePlaceDestinationOf({ placeId }) }).label;
