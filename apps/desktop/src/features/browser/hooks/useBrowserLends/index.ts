import { useEffect } from 'react';
import type { SessionId } from '@goodboy/types';
import { useAppStore } from '../../../../store';
import { listenTabLend } from '../../listenTabLend';

type Params = {
  readonly sessionId: SessionId;
  readonly hostSessionId: SessionId;
};

export const useBrowserLends = ({ sessionId, hostSessionId }: Params): void => {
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
      for (const id of new Set([sessionId, hostSessionId])) {
        void useAppStore.getState().loadBrowserLends({ sessionId: id });
      }
    });
    return () => {
      isLive = false;
      unlisten?.();
    };
  }, [sessionId, hostSessionId]);
};
