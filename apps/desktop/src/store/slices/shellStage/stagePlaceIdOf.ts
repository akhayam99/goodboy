import { STAGE_PLACE_IDS, type StagePlaceId } from './stagePlaceIds';

type Params = {
  readonly id: string;
};

export const stagePlaceIdOf = ({ id }: Params): StagePlaceId | null =>
  STAGE_PLACE_IDS.find((placeId) => placeId === id) ?? null;
