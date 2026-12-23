import { useEffect, useRef } from 'react';
import { formatError } from '@goodboy/ui';
import { useAppStore } from '../../../../store';
import { voiceListenWait } from '../../commands/voiceListenWait';
import { isAnswerPending } from '../../listening/isAnswerPending';

type Sent = {
  readonly listenId: string;
  readonly isWaiting: boolean;
};

export const useListeningWait = (): void => {
  const listenId = useAppStore((state) => state.voiceListening?.listenId ?? null);
  const windowLabel = useAppStore((state) => state.voiceListening?.windowLabel ?? null);
  const isWaiting = useAppStore((state) => isAnswerPending({ state }));
  const sentRef = useRef<Sent | null>(null);
  useEffect(() => {
    if (listenId === null || windowLabel === null) {
      sentRef.current = null;
      return;
    }
    const sent = sentRef.current;
    const wasWaiting = sent !== null && sent.listenId === listenId && sent.isWaiting;
    sentRef.current = { listenId, isWaiting };
    if (wasWaiting === isWaiting) {
      return;
    }
    void voiceListenWait({ windowLabel, listenId, isWaiting }).catch((error: unknown) =>
      console.warn(`voice listen wait failed: ${formatError(error)}`),
    );
  }, [listenId, windowLabel, isWaiting]);
};
