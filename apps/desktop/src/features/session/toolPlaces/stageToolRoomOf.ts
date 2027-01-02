import type { PaneRect } from '@goodboy/ui';
import { dockFootLeftOf } from '@goodboy/ui/dock-frame';
import { selectStageShownTree } from '../../../shared/navigation/selectStageShownTree';
import { stageViewKeyOf } from '../../../shared/navigation/stageViewKeyOf';
import { stageBaseTreeOf } from '../../../store/slices/shellStage/stageBaseTreeOf';
import type { StageRoom } from '../../../store/slices/shellStage/types';
import type { StageAddress } from '../../../shared/navigation/stageAddress';
import { stagePageWidthOf } from './stagePageWidthOf';

type Params = {
  readonly state: StageAddress;
  readonly toolKey: string;
  readonly stage: Pick<PaneRect, 'width' | 'height'>;
};

export const stageToolRoomOf = ({ state, toolKey, stage }: Params): StageRoom => {
  const soloId = stageViewKeyOf({ state });
  const tree =
    soloId === null
      ? null
      : stageBaseTreeOf({ tree: selectStageShownTree({ state }), anchorId: soloId });
  const { width } = stage;
  const height = stage.height + dockFootLeftOf({ root: document, key: toolKey });
  return tree === null
    ? { width, height }
    : { width: stagePageWidthOf({ tree, width, height, without: toolKey }), height };
};
