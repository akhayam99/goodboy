import { useEffect } from 'react';
import { useAppStore } from '../../../store';

export const useVoiceWords = (): void => {
  const isUnread = useAppStore((state) => state.voiceWordsRead === 'unread');
  useEffect(() => {
    if (isUnread) {
      void useAppStore.getState().loadVoiceWords();
    }
  }, [isUnread]);
};
