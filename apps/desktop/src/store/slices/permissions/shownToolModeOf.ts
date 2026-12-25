import { chosenModeOf, DEFAULT_AUTO_LEVEL, toolModeWithin } from '@goodboy/core/auto';
import type { ClaudePermissionMode, SessionId } from '@goodboy/types';
import { parseAutoLevelSetting } from '../../runtime/auto/level/parseAutoLevelSetting';
import type { AppStore } from '../../store';
import { sessionById } from '../sessions/sessionIndex';

type Params = {
  readonly state: Pick<AppStore, 'sessions' | 'workspaces' | 'workspaceValues' | 'autoTreeViews'>;
  readonly sessionId: SessionId;
};

export const shownToolModeOf = ({ state, sessionId }: Params): ClaudePermissionMode | null => {
  const session = sessionById(state.sessions, sessionId);
  if (session === undefined) {
    return null;
  }
  if ((state.autoTreeViews[sessionId] ?? []).length === 0) {
    return session.permissionMode;
  }
  const { sessions, defaultLevel } = parseAutoLevelSetting({
    raw: state.workspaceValues[session.workspaceId]?.['auto.level'] ?? null,
  });
  const workspace = state.workspaces.find((candidate) => candidate.id === session.workspaceId);
  return toolModeWithin({
    level: sessions[sessionId] ?? defaultLevel ?? DEFAULT_AUTO_LEVEL,
    chosen: chosenModeOf({
      workspaceMode: workspace?.defaultPermissionMode ?? null,
      sessionMode: session.permissionMode,
    }),
  });
};
