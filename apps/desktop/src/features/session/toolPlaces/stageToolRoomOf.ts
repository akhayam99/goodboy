import type { PaneRect } from '@goodboy/ui';
import { dockFootLeftOf } from '@goodboy/ui/dock-frame';
import { selectStageTree } from '../../../shared/navigation/selectStageTree';
import { stageTreeWithSolo } from '../../../store/slices/shellStage/stageTreeWithSolo';
import type { StageRoom } from '../../../store/slices/shellStage/types';
import type { AppState } from '../../../store/types';
import { stagePageWidthOf } from './stagePageWidthOf';

type Params = {
  readonly state: Pick<AppState, 'shellStage' | 'currentWorkspaceId' | 'currentSessionId'>;
  readonly toolKey: string;
  readonly stage: Pick<PaneRect, 'width' | 'height'>;
};

export const stageToolRoomOf = ({ state, toolKey, stage }: Params): StageRoom => {
  const soloId = state.currentSessionId;
  const tree =
    stageTreeWithSolo({ tree: selectStageTree({ state }), soloId }) ??
    (soloId === null ? null : ({ kind: 'leaf', id: soloId } as const));
  const { width } = stage;
  const height = stage.height + dockFootLeftOf({ root: document, key: toolKey });
  return tree === null
    ? { width, height }
    : { width: stagePageWidthOf({ tree, width, height, without: toolKey }), height };
};
