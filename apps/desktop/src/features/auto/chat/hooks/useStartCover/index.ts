import { useEffect, useState } from 'react';
import { DEFAULT_AUTO_LEVEL } from '@goodboy/core/auto';
import type { SessionId } from '@goodboy/types';
import { useAppStore } from '../../../../../store';
import { isCoveredLevel } from '../../../../../store/runtime/auto/browser/isCoveredLevel';
import { parseAutoLevelSetting } from '../../../../../store/runtime/auto/level/parseAutoLevelSetting';
import { sessionById } from '../../../../../store/slices/sessions/sessionIndex';

type Params = {
  readonly sessionId: SessionId;
};

const LEVEL_KEY = 'auto.level';

export const useStartCover = ({ sessionId }: Params): boolean | null => {
  const workspaceId = useAppStore(
    (state) => sessionById(state.sessions, sessionId)?.workspaceId ?? null,
  );
  const raw = useAppStore((state) =>
    workspaceId === null ? null : (state.workspaceValues[workspaceId]?.[LEVEL_KEY] ?? null),
  );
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

  if (workspaceId !== null && raw === null && readOf !== workspaceId) {
    return null;
  }
  const { sessions, defaultLevel } = parseAutoLevelSetting({ raw });
  return isCoveredLevel({ level: sessions[sessionId] ?? defaultLevel ?? DEFAULT_AUTO_LEVEL });
};
