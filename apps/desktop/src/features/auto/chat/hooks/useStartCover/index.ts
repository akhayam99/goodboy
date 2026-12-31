import { useEffect, useState } from 'react';
import type { SessionId } from '@goodboy/types';
import { useAppStore } from '../../../../../store';
import { isSessionCovered } from '../../../../../store/runtime/auto/browser/isSessionCovered';
import { READ_FAILED } from '../../../../../store/slices/notifications/errorRecovery';
import { sessionById } from '../../../../../store/slices/sessions/sessionIndex';

type Params = {
  readonly sessionId: SessionId;
};

const LEVEL_KEY = 'auto.level';

export const useStartCover = ({ sessionId }: Params): boolean | null => {
  const workspaceId = useAppStore(
    (state) => sessionById(state.sessions, sessionId)?.workspaceId ?? null,
  );
  const isKnown = useAppStore(
    (state) =>
      workspaceId === null || state.workspaceValues[workspaceId]?.[LEVEL_KEY] !== undefined,
  );
  const isCovered = useAppStore((state) => isSessionCovered({ state, sessionId }));
  const loadWorkspaceValue = useAppStore((state) => state.loadWorkspaceValue);
  const reportError = useAppStore((state) => state.reportError);
  const [readOf, setReadOf] = useState<string | null>(null);

  useEffect(() => {
    if (workspaceId === null) {
      return;
    }
    loadWorkspaceValue({ workspaceId, key: LEVEL_KEY })
      .then(() => setReadOf(workspaceId))
      .catch((error: unknown) => {
        void reportError({
          recovery: READ_FAILED,
          title: "Couldn't read how far the agent goes in the browser",
          error,
          workspaceId,
        });
      });
  }, [loadWorkspaceValue, reportError, workspaceId]);

  return isKnown || readOf === workspaceId ? isCovered : null;
};
