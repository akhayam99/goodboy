import type { DockStageSource } from '@goodboy/ui';
import { useAppStore } from '../../../../store';
import { selectStageShownTree } from '../../../../shared/navigation/selectStageShownTree';
import { stageViewKeyOf } from '../../../../shared/navigation/stageViewKeyOf';
import { stageViewTitleOf } from '../../../../shared/navigation/stageViewTitleOf';
import { stageFitHintsOf } from '../../../../store/slices/shellStage/stageFitHintsOf';
import { stageGuestCellsOf } from './stageGuestCellsOf';
import { stageGuestNameOf } from './stageGuestNameOf';
import { stageGuestSpotsOf } from './stageGuestSpotsOf';
import { stagePageWidthOf } from '../../../../features/session/toolPlaces/stagePageWidthOf';
import { stageToolRoomOf } from '../../../../features/session/toolPlaces/stageToolRoomOf';

export const STAGE_GUEST_SOURCE: DockStageSource = {
  spotsOf: ({ key }) => {
    const surfaces = document.querySelector('[data-stage-surfaces]');
    if (surfaces === null) {
      return [];
    }
    const state = useAppStore.getState();
    const box = surfaces.getBoundingClientRect();
    const stage = { x: box.x, y: box.y, width: box.width, height: box.height };
    const room = stageToolRoomOf({ state, toolKey: key, stage });
    return stageGuestSpotsOf({
      tree: selectStageShownTree({ state }),
      soloId: stageViewKeyOf({ state }),
      key,
      cells: stageGuestCellsOf({ root: surfaces }),
      stage,
      room,
      hints: stageFitHintsOf({ state, movingKey: key }),
      widthOf: ({ tree }) =>
        stagePageWidthOf({ tree, width: box.width, height: box.height, without: key }),
      nameOf: ({ id }) =>
        stageGuestNameOf({ id, title: stageViewTitleOf({ sessions: state.sessions, id }) }),
    }).map((spot) => ({ ...spot, room }));
  },
};
