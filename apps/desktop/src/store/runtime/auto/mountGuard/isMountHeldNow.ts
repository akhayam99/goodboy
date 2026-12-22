import type { Database } from '@goodboy/db';
import type { SessionId } from '@goodboy/types';
import { readHeldMountIds } from './readHeldMountIds';

type Params = {
  readonly db: Database;
  readonly sessionId: SessionId;
  readonly mountId: string;
};

export const isMountHeldNow = async ({ db, sessionId, mountId }: Params): Promise<boolean> => {
  const held = await readHeldMountIds({ db, sessionId }).catch(() => 'all' as const);
  return held === 'all' || held.has(mountId);
};
