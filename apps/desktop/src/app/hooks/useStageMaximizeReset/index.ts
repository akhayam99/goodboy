import { useEffect } from 'react';
import { useAppStore } from '../../../store';

export const useStageMaximizeReset = (): void => {
  const workspaceId = useAppStore((state) => state.currentWorkspaceId);
  const current = useAppStore((state) => state.currentSessionId);
  const maximizedId = useAppStore((state) =>
    state.currentWorkspaceId === null
      ? null
      : (state.shellStageMaximized[state.currentWorkspaceId] ?? null),
  );
  const setMaximized = useAppStore((state) => state.setStageMaximized);
  useEffect(() => {
    if (workspaceId === null || maximizedId === null || current === null) {
      return;
    }
    if (current !== maximizedId) {
      setMaximized({ workspaceId, sessionId: null });
    }
  }, [workspaceId, maximizedId, current, setMaximized]);
};
