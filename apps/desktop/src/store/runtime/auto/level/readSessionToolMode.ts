import { listAutoTreesOfSession, type Database } from '@goodboy/db';
import {
  FAIL_CLOSED_PERMISSION_MODE,
  type ClaudePermissionMode,
  type Session,
} from '@goodboy/types';
import { readSessionReach } from './readSessionReach';

type Params = {
  readonly db: Database;
  readonly session: Session;
};

const readMode = async ({ db, session }: Params): Promise<ClaudePermissionMode> => {
  const trees = await listAutoTreesOfSession({ db, sessionId: session.id });
  if (trees.length === 0) {
    return session.permissionMode;
  }
  const { mode } = await readSessionReach({ db, sessionId: session.id });
  return mode;
};

export const readSessionToolMode = ({ db, session }: Params): Promise<ClaudePermissionMode> =>
  readMode({ db, session }).catch((): ClaudePermissionMode => FAIL_CLOSED_PERMISSION_MODE);
