import type { WorkspaceId } from '@goodboy/types';
import { openDestination } from '../../shared/navigation/openDestination';
import { useAppStore } from '../../store';

type Params = {
  readonly workspaceId: WorkspaceId;
};

export const refreshMail = ({ workspaceId }: Params): void => {
  const { appStudio, loadMail } = useAppStore.getState();
  if (appStudio?.kind !== 'mail') {
    openDestination({ id: 'mail' });
  }
  void loadMail({ workspaceId, canOpenMail: true, isFresh: true, isPressed: true });
};
