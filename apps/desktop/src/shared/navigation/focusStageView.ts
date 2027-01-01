import { stageViewOf } from '../../store/slices/shellStage/stageViewOf';
import { focusStagePlace } from './focusStagePlace';
import { focusStageSession } from './focusStageSession';

type Params = {
  readonly id: string;
};

export const focusStageView = ({ id }: Params): void => {
  const view = stageViewOf({ id });
  if (view.kind === 'place') {
    focusStagePlace({ placeId: view.placeId });
    return;
  }
  focusStageSession({ sessionId: view.sessionId });
};
