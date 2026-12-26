import { useEffect, useRef } from 'react';
import { useAppStore } from '../../store';
import { onWindowClose } from '../../features/workspace/window';

export const HeldAnswerBridge = () => {
  const isReady = useAppStore((state) => state.boardReady);
  const hasStarted = useRef(false);
  useEffect(() => {
    if (!isReady || hasStarted.current) {
      return;
    }
    hasStarted.current = true;
    void useAppStore.getState().sendWrittenAnswers();
  }, [isReady]);
  useEffect(() => {
    let isLive = true;
    let off = (): void => undefined;
    void onWindowClose(() => void useAppStore.getState().settleHeldAnswers()).then((unlisten) => {
      if (!isLive) {
        unlisten();
        return;
      }
      off = unlisten;
    });
    return () => {
      isLive = false;
      off();
    };
  }, []);
  return null;
};
