import type { PaneLeafRect } from '@goodboy/ui';
import { stagePlaceIdOf } from '../../../../../store/slices/shellStage/stagePlaceIdOf';
import type { StagePlaceId } from '../../../../../store/slices/shellStage/stagePlaceIds';

type Params = {
  readonly hasTree: boolean;
  readonly soloPlace: StagePlaceId | null;
  readonly views: ReadonlyArray<PaneLeafRect>;
  readonly rects: ReadonlyArray<PaneLeafRect>;
};

type PlaceCell = {
  readonly placeId: StagePlaceId;
  readonly rect: PaneLeafRect | null;
};

export const stagePlaceCellsOf = ({
  hasTree,
  soloPlace,
  views,
  rects,
}: Params): ReadonlyArray<PlaceCell> => {
  if (!hasTree) {
    return soloPlace === null ? [] : [{ placeId: soloPlace, rect: null }];
  }
  return views.flatMap(({ id }) => {
    const placeId = stagePlaceIdOf({ id });
    return placeId === null
      ? []
      : [{ placeId, rect: rects.find((rect) => !rect.isTool && rect.id === id) ?? null }];
  });
};
