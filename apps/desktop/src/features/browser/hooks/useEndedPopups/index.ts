import { useEffect } from 'react';
import { endPopupTab } from '../../endPopupTab';
import { listenTabEnded } from '../../listenTabEnded';

export const useEndedPopups = (): void => {
  useEffect(() => {
    let isLive = true;
    let unlisten: (() => void) | null = null;
    void listenTabEnded({
      onEnded: ({ ended }) => {
        void endPopupTab({ ended });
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
  }, []);
};
