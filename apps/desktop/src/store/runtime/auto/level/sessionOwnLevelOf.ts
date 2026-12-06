import type { AutoLevel } from '@goodboy/core/auto';
import type { Database } from '@goodboy/db';
import type { SessionId } from '@goodboy/types';
import { autoLevelSetting } from './autoLevelSetting';

type Params = {
  readonly db: Database;
  readonly sessionId: SessionId;
};

export const sessionOwnLevelOf = async ({ db, sessionId }: Params): Promise<AutoLevel | null> => {
  const { value } = await autoLevelSetting({ db, target: { sessionId } });
  return value.sessions[sessionId] ?? null;
};
