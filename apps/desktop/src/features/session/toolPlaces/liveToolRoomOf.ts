import type { StageRoom } from '../../../store/slices/shellStage/types';
import { stageToolRoomOf } from './stageToolRoomOf';

type Params = {
  readonly state: Parameters<typeof stageToolRoomOf>[0]['state'];
  readonly key: string;
};

export const liveToolRoomOf = ({ state, key }: Params): StageRoom | null => {
  const box = document.querySelector('[data-stage-surfaces]')?.getBoundingClientRect();
  return box === undefined || box.width <= 0 || box.height <= 0
    ? null
    : stageToolRoomOf({ state, toolKey: key, stage: box });
};
