import { useEffect } from 'react';
import { useAppStore } from '../../store';
import { tellQuitHeld } from '../../features/workspace/appQuit';

export const HeldAnswerBridge = () => {
  const workspaceId = useAppStore((state) => (state.boardReady ? state.currentWorkspaceId : null));
  const windows = useAppStore((state) => Object.keys(state.windowPresence).sort().join(' '));
  const heldCount = useAppStore((state) => state.heldAnswers.length);
  useEffect(() => {
    if (workspaceId !== null) {
      void useAppStore.getState().sendWrittenAnswers();
    }
  }, [windows, workspaceId]);
  useEffect(() => {
    void tellQuitHeld({ count: heldCount });
  }, [heldCount]);
  return null;
};
