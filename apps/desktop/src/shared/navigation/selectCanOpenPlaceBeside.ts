import type { AppState } from '../../store/types';
import type { StagePlaceId } from '../../store/slices/shellStage/stagePlaceIds';
import { selectStageViewIds } from './selectStageViewIds';
import { stageViewKeyOf } from './stageViewKeyOf';

type Params = {
  readonly state: AppState;
  readonly placeId: StagePlaceId;
};

export const selectCanOpenPlaceBeside = ({ state, placeId }: Params): boolean => {
  const key = stageViewKeyOf({ state });
  return key !== null && key !== placeId && !selectStageViewIds({ state }).includes(placeId);
};
