import type { DockPanelPlace } from '@goodboy/ui/pane-grid';
import { selectStageViewTree } from '../../../shared/navigation/selectStageViewTree';
import { useAppStore } from '../../../store';
import { liveToolRoomOf } from './liveToolRoomOf';
import { toolPlacesOf } from './toolPlacesOf';

type Params = {
  readonly key: string;
};

export const liveToolPlacesOf = ({ key }: Params): ReadonlyArray<DockPanelPlace> => {
  const state = useAppStore.getState();
  return toolPlacesOf({
    state,
    tree: selectStageViewTree({ state }),
    key,
    room: liveToolRoomOf({ state, key }),
  });
};
