import { useAppStore } from '../../store';
import type { StagePlaceId } from '../../store/slices/shellStage/stagePlaceIds';
import { moveKeyboardToCell } from '../shellFocus/moveKeyboardToCell';
import { openStagePlace } from './openStagePlace';
import { selectStageViewIds } from './selectStageViewIds';

type Params = {
  readonly placeId: StagePlaceId;
};

export const focusStagePlace = ({ placeId }: Params): void => {
  const state = useAppStore.getState();
  if (!selectStageViewIds({ state }).includes(placeId)) {
    openStagePlace({ placeId });
  }
  state.focusStagePlace({ placeId });
  moveKeyboardToCell({ id: placeId });
};
