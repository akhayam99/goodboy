import type { StagePlaceId } from '../../store/slices/shellStage/stagePlaceIds';
import { stagePlaceOfStudio } from '../../store/slices/shellStage/stagePlaceOfStudio';
import type { StudioKind } from '../../store/slices/navigation/studio';
import type { StageAddress } from './stageAddress';
import { selectStageViewIds } from './selectStageViewIds';

type Params = {
  readonly state: StageAddress;
  readonly kind: StudioKind;
};

export const stageCellOfStudio = ({ state, kind }: Params): StagePlaceId | null => {
  const placeId = stagePlaceOfStudio({ kind });
  const top = state.appStudio?.kind ?? null;
  const address = stagePlaceOfStudio({ kind: top });
  const isCovered = top !== null && address === null;
  return placeId !== null &&
    placeId !== address &&
    !isCovered &&
    selectStageViewIds({ state }).includes(placeId)
    ? placeId
    : null;
};
