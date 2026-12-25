import {
  chosenModeOf,
  levelWithin,
  toolModeWithin,
  DEFAULT_AUTO_LEVEL,
  type AutoLevel,
} from '@goodboy/core/auto';
import { getSessionById, getWorkspaceById, type Database } from '@goodboy/db';
import type { ClaudePermissionMode, SessionId } from '@goodboy/types';
import { autoLevelSetting } from './autoLevelSetting';

export type SessionReach = Readonly<{
  level: AutoLevel;
  mode: ClaudePermissionMode;
}>;

type Params = {
  readonly db: Database;
  readonly sessionId: SessionId;
};

export const readSessionReach = async ({ db, sessionId }: Params): Promise<SessionReach> => {
  const { workspaceId, value } = await autoLevelSetting({ db, target: { sessionId } });
  const [session, workspace] = await Promise.all([
    getSessionById(db, sessionId),
    getWorkspaceById({ db, id: workspaceId }),
  ]);
  if (session === null || workspace === null) {
    throw new Error('The session no longer exists.');
  }
  const chosen = chosenModeOf({
    workspaceMode: workspace.defaultPermissionMode ?? null,
    sessionMode: session.permissionMode,
  });
  const level = value.sessions[sessionId] ?? value.defaultLevel ?? DEFAULT_AUTO_LEVEL;
  return { level: levelWithin({ level, chosen }), mode: toolModeWithin({ level, chosen }) };
};
