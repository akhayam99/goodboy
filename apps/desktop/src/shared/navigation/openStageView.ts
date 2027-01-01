import { stageViewOf } from '../../store/slices/shellStage/stageViewOf';
import { focusStageSession } from './focusStageSession';
import { openStagePlace } from './openStagePlace';

type Params = {
  readonly id: string;
};

export const openStageView = ({ id }: Params): void => {
  const view = stageViewOf({ id });
  if (view.kind === 'place') {
    openStagePlace({ placeId: view.placeId });
    return;
  }
  focusStageSession({ sessionId: view.sessionId });
};
