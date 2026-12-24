import { useEffect } from 'react';
import { useShallow } from 'zustand/react/shallow';
import type { SessionId } from '@goodboy/types';
import { useAppStore } from '../../../../store';
import { listenTabLend } from '../../listenTabLend';

const sessionIdsOf = (): ReadonlyArray<SessionId> => {
  const state = useAppStore.getState();
  return state.sessions
    .filter((session) => session.workspaceId === state.currentWorkspaceId)
    .map((session) => session.id);
};

export const useBrowserAskWatch = (): void => {
  const key = useAppStore(
    useShallow((state) =>
      state.sessions
        .filter((session) => session.workspaceId === state.currentWorkspaceId)
        .map((session) => session.id),
    ),
  ).join(',');

  useEffect(() => {
    let isLive = true;
    let unlisten: (() => void) | null = null;
    void listenTabLend({
      onLend: ({ lend }) => useAppStore.getState().applyBrowserLendEvent({ event: lend }),
    }).then((stop) => {
      if (!isLive) {
        stop();
        return;
      }
      unlisten = stop;
      for (const sessionId of sessionIdsOf()) {
        void useAppStore.getState().loadBrowserLends({ sessionId });
      }
    });
    return () => {
      isLive = false;
      unlisten?.();
    };
  }, [key]);
};
