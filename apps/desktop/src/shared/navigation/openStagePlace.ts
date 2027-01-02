import { BOARD_PLACE, useAppStore } from '../../store';
import type { StagePlaceId } from '../../store/slices/shellStage/stagePlaceIds';
import { selectStageStudio } from './selectStageStudio';

type Params = {
  readonly placeId: StagePlaceId;
};

export const openStagePlace = ({ placeId }: Params): void => {
  const state = useAppStore.getState();
  const studio = selectStageStudio({ state, placeId });
  state.navigate(studio === null ? { to: BOARD_PLACE } : { studio });
};
