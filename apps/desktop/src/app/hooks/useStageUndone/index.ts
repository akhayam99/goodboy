import { useEffect, useEffectEvent, useRef } from 'react';
import { useAppStore } from '../../../store';
import { sessionBackOf } from '../../../store/slices/shellStage/sessionBackOf';
import { focusStageSession } from '../../../shared/navigation/focusStageSession';

export const useStageUndone = (): void => {
  const undone = useAppStore((state) => state.shellStageUndone);
  const currentId = useAppStore((state) =>
    state.appStudio === null ? state.currentSessionId : null,
  );
  const handledRef = useRef(undone);
  const openBack = useEffectEvent(() => {
    const sessionId = undone === null ? null : sessionBackOf({ currentId, ...undone });
    if (sessionId !== null) {
      focusStageSession({ sessionId });
    }
  });
  useEffect(() => {
    if (handledRef.current !== undone) {
      handledRef.current = undone;
      openBack();
    }
  }, [undone]);
};
