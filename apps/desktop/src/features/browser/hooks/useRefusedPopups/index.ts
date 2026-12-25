import { useEffect, useRef } from 'react';
import { listenPopupRefused } from '../../listenPopupRefused';
import { popupRefusedText } from '../../popupRefusedText';

type RefusedParams = {
  readonly text: string;
};

type Params = {
  readonly liveId: string | undefined;
  readonly onRefused: (params: RefusedParams) => void;
};

export const useRefusedPopups = ({ liveId, onRefused }: Params): void => {
  const onRefusedRef = useRef(onRefused);
  onRefusedRef.current = onRefused;
  const liveIdRef = useRef(liveId);
  liveIdRef.current = liveId;

  useEffect(() => {
    let isLive = true;
    let unlisten: (() => void) | null = null;
    void listenPopupRefused({
      onRefused: ({ refused }) => {
        if (refused.openerId === liveIdRef.current) {
          onRefusedRef.current({ text: popupRefusedText({ reason: refused.reason }) });
        }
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
