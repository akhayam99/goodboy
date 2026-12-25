import { useEffect } from 'react';
import { isTauriRuntime } from '../../../../shared/lib/isTauriRuntime';
import { useAppStore } from '../../../../store';
import { hearReplyState } from '../../reply/hearReplyState';
import { listenReplyEvents } from '../../reply/listenReplyEvents';

const readWhenUnread = (): void => {
  const state = useAppStore.getState();
  if (state.voiceReplyVoices === null) {
    void state.loadReplyVoices();
  }
};

export const useReplyVoices = (): void => {
  useEffect(() => {
    if (!isTauriRuntime()) {
      return;
    }
    let stop: (() => void) | null = null;
    let isGone = false;
    void listenReplyEvents({
      onVoice: ({ voice }) => useAppStore.getState().noteReplyVoice({ voice }),
      onSpeech: ({ speech }) => hearReplyState({ speech, getState: useAppStore.getState }),
    }).then((teardown) => {
      if (isGone) {
        teardown();
        return;
      }
      stop = teardown;
      readWhenUnread();
    });
    window.addEventListener('focus', readWhenUnread);
    return () => {
      isGone = true;
      stop?.();
      window.removeEventListener('focus', readWhenUnread);
    };
  }, []);
};
