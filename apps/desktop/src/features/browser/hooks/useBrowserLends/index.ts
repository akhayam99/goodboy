import { useContext, useEffect, useRef } from 'react';
import type { SessionId } from '@goodboy/types';
import { ToastContext } from '../../../../shared/components/Toast/toastContext';
import { useAppStore } from '../../../../store';
import { listenTabLend } from '../../listenTabLend';
import { TAKEN_TOAST } from '../../lendWords';

type Params = {
  readonly sessionId: SessionId;
  readonly hostSessionId: SessionId;
};

export const useBrowserLends = ({ sessionId, hostSessionId }: Params): void => {
  const toast = useContext(ToastContext);
  const showRef = useRef(toast?.showToast);
  showRef.current = toast?.showToast;

  useEffect(() => {
    let isLive = true;
    let unlisten: (() => void) | null = null;
    void listenTabLend({
      onLend: ({ lend }) => {
        useAppStore.getState().applyBrowserLendEvent({ event: lend });
        if (lend.state === 'ended' && lend.endReason === 'taken') {
          showRef.current?.({
            kind: 'info',
            message: TAKEN_TOAST,
            dedupeKey: `browser-lend-taken:${lend.tabId}`,
          });
        }
      },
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
