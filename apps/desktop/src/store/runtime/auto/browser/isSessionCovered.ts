import { DEFAULT_AUTO_LEVEL } from '@goodboy/core/auto';
import type { SessionId } from '@goodboy/types';
import type { AppState } from '../../../types';
import { sessionById } from '../../../slices/sessions/sessionIndex';
import { parseAutoLevelSetting } from '../level/parseAutoLevelSetting';
import { isCoveredLevel } from './isCoveredLevel';

type Params = {
  readonly state: Pick<AppState, 'sessions' | 'workspaceValues'>;
  readonly sessionId: SessionId;
};

export const isSessionCovered = ({ state, sessionId }: Params): boolean => {
  const workspaceId = sessionById(state.sessions, sessionId)?.workspaceId;
  const raw =
    workspaceId === undefined ? null : (state.workspaceValues[workspaceId]?.['auto.level'] ?? null);
  const { sessions, defaultLevel } = parseAutoLevelSetting({ raw });
  return isCoveredLevel({ level: sessions[sessionId] ?? defaultLevel ?? DEFAULT_AUTO_LEVEL });
};
