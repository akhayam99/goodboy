import type { WorkspaceId } from '@goodboy/types';
import { useAppStore } from '../../store';

type Params = {
  readonly workspaceId: WorkspaceId;
};

export const readMailNow = ({ workspaceId }: Params): Promise<void> =>
  useAppStore
    .getState()
    .loadMail({ workspaceId, canOpenMail: true, isFresh: true, isPressed: true });
