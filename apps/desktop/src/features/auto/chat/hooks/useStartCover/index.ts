import { useEffect, useState } from 'react';
import type { SessionId } from '@goodboy/types';
import { useAppStore } from '../../../../../store';
import { isSessionCovered } from '../../../../../store/runtime/auto/browser/isSessionCovered';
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
  const [readOf, setReadOf] = useState<string | null>(null);

  useEffect(() => {
    if (workspaceId === null) {
      return;
    }
    loadWorkspaceValue({ workspaceId, key: LEVEL_KEY })
      .catch((error: unknown) => console.warn('read the level for the start card failed', error))
      .finally(() => setReadOf(workspaceId));
  }, [loadWorkspaceValue, workspaceId]);

  return isKnown || readOf === workspaceId ? isCovered : null;
};
