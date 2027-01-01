import type { PaneRect } from '@goodboy/ui';
import { dockFootLeftOf } from '@goodboy/ui/dock-frame';
import { selectStageViewTree } from '../../../shared/navigation/selectStageViewTree';
import type { StageRoom } from '../../../store/slices/shellStage/types';
import { stagePageWidthOf } from './stagePageWidthOf';

type Params = {
  readonly state: Parameters<typeof selectStageViewTree>[0]['state'];
  readonly toolKey: string;
  readonly stage: Pick<PaneRect, 'width' | 'height'>;
};

export const stageToolRoomOf = ({ state, toolKey, stage }: Params): StageRoom => {
  const soloId = state.currentSessionId;
  const tree =
    selectStageViewTree({ state }) ??
    (soloId === null ? null : ({ kind: 'leaf', id: soloId } as const));
  const { width } = stage;
  const height = stage.height + dockFootLeftOf({ root: document, key: toolKey });
  return tree === null
    ? { width, height }
    : { width: stagePageWidthOf({ tree, width, height, without: toolKey }), height };
};
