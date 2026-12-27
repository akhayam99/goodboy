import { useEffect, useState } from 'react';
import type { WorkspaceId } from '@goodboy/types';
import { useAppStore } from '../../../../store';
import { ImportSessionDialog } from '../ImportSessionDialog';

export const SessionImportBridge = () => {
  const [workspaceId, setWorkspaceId] = useState<WorkspaceId | null>(null);

  useEffect(() => {
    const onRequest = () => setWorkspaceId(useAppStore.getState().currentWorkspaceId);
    window.addEventListener('goodboy:import-session', onRequest);
    return () => window.removeEventListener('goodboy:import-session', onRequest);
  }, []);

  if (workspaceId === null) {
    return null;
  }
  return <ImportSessionDialog workspaceId={workspaceId} onClose={() => setWorkspaceId(null)} />;
};
