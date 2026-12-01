import { useEffect } from 'react';
import type { WorkspaceId } from '@goodboy/types';
import { useAppStore } from '../../../../../store';

type Params = {
  readonly workspaceId: WorkspaceId;
};

export const useHydrateSessionDraft = ({ workspaceId }: Params): void => {
  useEffect(() => {
    useAppStore.getState().hydrateSessionDraft({ workspaceId });
  }, [workspaceId]);
};
