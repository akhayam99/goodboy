import { toolModeOfLevel } from '@goodboy/core/auto';
import { listAutoTreesOfSession, type Database } from '@goodboy/db';
import {
  FAIL_CLOSED_PERMISSION_MODE,
  type ClaudePermissionMode,
  type Session,
} from '@goodboy/types';
import { readAutoLevel } from './readAutoLevel';

type Params = {
  readonly db: Database;
  readonly session: Session;
};

const readMode = async ({ db, session }: Params): Promise<ClaudePermissionMode> => {
  const trees = await listAutoTreesOfSession({ db, sessionId: session.id });
  if (trees.length === 0) {
    return session.permissionMode;
  }
  const level = await readAutoLevel({ db, target: { sessionId: session.id } });
  return toolModeOfLevel({ level });
};

export const readSessionToolMode = ({ db, session }: Params): Promise<ClaudePermissionMode> =>
  readMode({ db, session }).catch((): ClaudePermissionMode => FAIL_CLOSED_PERMISSION_MODE);
