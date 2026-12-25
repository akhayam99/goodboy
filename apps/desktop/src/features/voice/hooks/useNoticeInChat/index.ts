import { useEffect } from 'react';
import { useAppStore } from '../../../../store';
import { endCardStay } from '../../endCardStay';
import { noticeCardOf } from '../../noticeCardOf';

type Params = {
  readonly isPaneOpen: boolean;
};

export const useNoticeInChat = ({ isPaneOpen }: Params): void => {
  const mic = useAppStore((state) => state.voiceMic);
  const note = useAppStore((state) => state.voiceListenNote);
  const dismissedKey = useAppStore((state) => state.voiceNoticeDismissedKey);
  useEffect(() => {
    const notice = noticeCardOf({ mic, note, dismissedKey });
    if (isPaneOpen && notice !== null) {
      endCardStay({ getState: useAppStore.getState, view: notice });
    }
  }, [isPaneOpen, mic, note, dismissedKey]);
};
