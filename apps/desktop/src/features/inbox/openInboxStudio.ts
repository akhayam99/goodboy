import type { WorkspaceId } from '@goodboy/types';
import { useAppStore } from '../../store';
import type { InboxStudioFocus } from '../../store';
import { openInboxStudioIn } from './openInboxStudioIn';

type Params = {
  readonly focus: Partial<InboxStudioFocus>;
  readonly workspaceId?: WorkspaceId | null;
};

export const openInboxStudio = ({ focus, workspaceId = null }: Params): void => {
  openInboxStudioIn({ get: useAppStore.getState, focus, workspaceId });
};
