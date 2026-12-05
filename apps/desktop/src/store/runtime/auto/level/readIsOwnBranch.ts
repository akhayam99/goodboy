import { getSessionMount, type Database } from '@goodboy/db';
import { brandId, type MountId, type SessionId } from '@goodboy/types';

type Params = {
  readonly db: Database;
  readonly sessionId: SessionId;
  readonly mountId: string;
  readonly branch: string | null;
};

const readMountIsOwn = async ({ db, sessionId, mountId, branch }: Params): Promise<boolean> => {
  const mount = await getSessionMount({
    db,
    sessionId,
    mountId: brandId<MountId>({ value: mountId }),
  });
  if (mount === null || branch === null || mount.branch !== branch) {
    return false;
  }
  return mount.branchOrigin === 'created' && mount.baseBranch !== branch;
};

export const readIsOwnBranch = ({ db, sessionId, mountId, branch }: Params): Promise<boolean> =>
  readMountIsOwn({ db, sessionId, mountId, branch }).catch(() => false);
