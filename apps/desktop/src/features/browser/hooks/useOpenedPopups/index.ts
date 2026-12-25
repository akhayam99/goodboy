import { useEffect } from 'react';
import type { SessionId } from '@goodboy/types';
import { listenTabOpened } from '../../listenTabOpened';
import { showPopupTab } from '../../showPopupTab';

type Params = {
  readonly sessionId: SessionId;
  readonly hostSessionId: SessionId;
};

export const useOpenedPopups = ({ sessionId, hostSessionId }: Params): void => {
  useEffect(() => {
    let isLive = true;
    let unlisten: (() => void) | null = null;
    void listenTabOpened({
      onOpened: ({ facts }) => {
        if (facts.sessionId !== sessionId) {
          return;
        }
        void showPopupTab({ facts, hostSessionId });
      },
    }).then((stop) => {
      if (!isLive) {
        stop();
        return;
      }
      unlisten = stop;
    });
    return () => {
      isLive = false;
      unlisten?.();
    };
  }, [sessionId, hostSessionId]);
};
