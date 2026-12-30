import type { WorkspaceId } from '@goodboy/types';
import { openDestination } from '../../shared/navigation/openDestination';
import { useAppStore } from '../../store';
import { readMailNow } from './readMailNow';

type Params = {
  readonly workspaceId: WorkspaceId;
};

export const refreshMail = ({ workspaceId }: Params): void => {
  const { appStudio } = useAppStore.getState();
  if (appStudio?.kind !== 'mail') {
    openDestination({ id: 'mail' });
  }
  void readMailNow({ workspaceId });
};
