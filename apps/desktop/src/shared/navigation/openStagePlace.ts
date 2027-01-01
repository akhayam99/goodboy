import { BOARD_PLACE, useAppStore } from '../../store';
import type { StagePlaceId } from '../../store/slices/shellStage/stagePlaceIds';

type Params = {
  readonly placeId: StagePlaceId;
};

export const openStagePlace = ({ placeId }: Params): void => {
  switch (placeId) {
    case '@board':
      useAppStore.getState().navigate({ to: BOARD_PLACE });
      return;
    default: {
      const unreachable: never = placeId;
      return unreachable;
    }
  }
};
