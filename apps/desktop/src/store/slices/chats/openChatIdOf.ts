import type { ChatId } from '@goodboy/types';
import type { StageAddress } from '../../../shared/navigation/stageAddress';
import { selectFocusedPlace } from '../../../shared/navigation/selectFocusedPlace';
import { selectStageStudio } from '../../../shared/navigation/selectStageStudio';
import type { AppState } from '../../types';

type Params = {
  readonly state: StageAddress & Pick<AppState, 'shellStageFocus' | 'shellStageStudios'>;
};

export const openChatIdOf = ({ state }: Params): ChatId | null => {
  const placeId = selectFocusedPlace({ state });
  const studio = placeId === null ? state.appStudio : selectStageStudio({ state, placeId });
  return studio?.kind === 'chat' ? studio.chatId : null;
};
