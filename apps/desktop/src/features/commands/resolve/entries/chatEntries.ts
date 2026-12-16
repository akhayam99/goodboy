import type { AppStore } from '../../../../store/store';
import { activityOf } from '../activityOf';
import type { IndexEntry } from '../indexEntry';

type Params = {
  readonly state: AppStore;
};

export const chatEntries = ({ state }: Params): ReadonlyArray<IndexEntry> => {
  const open = state.appStudio?.kind === 'chat' ? state.appStudio.chatId : null;
  return Object.values(state.chatsByWorkspace)
    .flat()
    .map((chat): IndexEntry => ({
      value: chat.id,
      label: chat.title,
      secondary: chat.preview === null ? [] : [chat.preview],
      detail: null,
      sessionId: null,
      projectId: null,
      activityAt: activityOf({ iso: chat.updatedAt }),
      isCurrent: chat.id === open,
    }));
};
