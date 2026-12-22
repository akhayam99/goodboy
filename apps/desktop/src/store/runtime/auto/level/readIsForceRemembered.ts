import { getSessionById, getSessionMount, type Database } from '@goodboy/db';
import {
  isForceAllowedIn,
  isForceMemoryRefusedFor,
  readForceAllowed,
} from '@goodboy/db/force-allowed';
import { brandId, type MountId, type SessionId } from '@goodboy/types';

type Params = {
  readonly db: Database;
  readonly sessionId: SessionId;
  readonly mountId: string;
  readonly branch: string | null;
};

const readRemembered = async ({ db, sessionId, mountId, branch }: Params): Promise<boolean> => {
  if (branch === null) {
    return false;
  }
  const [mount, session] = await Promise.all([
    getSessionMount({ db, sessionId, mountId: brandId<MountId>({ value: mountId }) }),
    getSessionById(db, sessionId),
  ]);
  if (
    mount === null ||
    session === null ||
    mount.projectId === null ||
    mount.branch !== branch ||
    isForceMemoryRefusedFor({ branch, base: mount.baseBranch })
  ) {
    return false;
  }
  const entries = await readForceAllowed({ db, workspaceId: session.workspaceId });
  return isForceAllowedIn({ entries, sessionId, projectId: mount.projectId, branch });
};

export const readIsForceRemembered = ({
  db,
  sessionId,
  mountId,
  branch,
}: Params): Promise<boolean> =>
  readRemembered({ db, sessionId, mountId, branch }).catch(() => false);
