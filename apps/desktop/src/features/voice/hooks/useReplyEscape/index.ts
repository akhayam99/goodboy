import { useEffect } from 'react';
import { registerEscapeLayer } from '@goodboy/ui';
import { useAppStore } from '../../../../store';
import { isWaitingCardFirst } from '../../isWaitingCardFirst';
import { stopReply } from '../../reply/stopReply';

const stopSpeaking = (): void => stopReply({ getState: useAppStore.getState });

export const useReplyEscape = (): void => {
  const isSpeaking = useAppStore((state) => state.voiceReplySpeaking !== null);
  useEffect(() => {
    if (!isSpeaking) {
      return;
    }
    return registerEscapeLayer(stopSpeaking, false, isWaitingCardFirst);
  }, [isSpeaking]);
};
