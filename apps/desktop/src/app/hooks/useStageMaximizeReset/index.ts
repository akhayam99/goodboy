import { useEffect } from 'react';
import { selectFocusedPlace } from '../../../shared/navigation/selectFocusedPlace';
import { useAppStore } from '../../../store';

export const useStageMaximizeReset = (): void => {
  const workspaceId = useAppStore((state) => state.currentWorkspaceId);
  const current = useAppStore((state) => state.currentSessionId);
  const maximizedId = useAppStore((state) =>
    state.currentWorkspaceId === null
      ? null
      : (state.shellStageMaximized[state.currentWorkspaceId] ?? null),
  );
  const focused = useAppStore((state) => selectFocusedPlace({ state }));
  const setMaximized = useAppStore((state) => state.setStageMaximized);
  useEffect(() => {
    const front = focused ?? current;
    if (workspaceId === null || maximizedId === null || front === null) {
      return;
    }
    if (front !== maximizedId) {
      setMaximized({ workspaceId, viewId: null });
    }
  }, [workspaceId, maximizedId, current, focused, setMaximized]);
};
