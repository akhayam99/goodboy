import type { AppState } from '../../store/types';
import { sessionById } from '../../store/slices/sessions/sessionIndex';
import { stagePlaceIdOf } from '../../store/slices/shellStage/stagePlaceIdOf';
import { sessionTitle } from '../utils/sessionTitle';
import { stagePlaceTitleOf } from './stagePlaceTitleOf';

type Params = {
  readonly sessions: AppState['sessions'];
  readonly id: string;
};

export const stageViewTitleOf = ({ sessions, id }: Params): string | null => {
  const placeId = stagePlaceIdOf({ id });
  if (placeId !== null) {
    return stagePlaceTitleOf({ placeId });
  }
  const session = sessionById(sessions, id);
  return session === undefined ? null : sessionTitle({ session });
};
