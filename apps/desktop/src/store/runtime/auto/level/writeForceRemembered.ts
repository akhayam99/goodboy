import { getSessionById, getSessionMount, type Database } from '@goodboy/db';
import { rememberForceAllowed } from '@goodboy/db/force-allowed';
import { brandId, type MountId, type SessionId } from '@goodboy/types';

type Params = {
  readonly db: Database;
  readonly sessionId: SessionId;
  readonly mountId: string;
  readonly branch: string | null;
  readonly now: number;
};

export const writeForceRemembered = async ({
  db,
  sessionId,
  mountId,
  branch,
  now,
}: Params): Promise<boolean> => {
  const [mount, session] = await Promise.all([
    getSessionMount({ db, sessionId, mountId: brandId<MountId>({ value: mountId }) }),
    getSessionById(db, sessionId),
  ]);
  if (
    branch === null ||
    mount === null ||
    session === null ||
    mount.projectId === null ||
    mount.branch !== branch
  ) {
    return false;
  }
  return rememberForceAllowed({
    db,
    workspaceId: session.workspaceId,
    base: mount.baseBranch,
    entry: { sessionId, projectId: mount.projectId, branch, allowedAt: now },
  });
};
