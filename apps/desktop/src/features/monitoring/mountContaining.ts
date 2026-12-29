import type { OwnedMount } from './ownedMountsOf';
import { placeKeyOf } from '@goodboy/types/helpers';

type Params = {
  readonly mounts: ReadonlyArray<OwnedMount>;
  readonly sessionId: string | null;
  readonly path: string | null;
};

export const mountContaining = ({ mounts, sessionId, path }: Params): OwnedMount | null => {
  if (path === null || path === '') {
    return null;
  }
  const where = placeKeyOf({ path });
  let best: OwnedMount | null = null;
  for (const mount of mounts) {
    if (sessionId !== null && mount.sessionId !== sessionId) {
      continue;
    }
    const root = placeKeyOf({ path: mount.worktreePath });
    const isInside = where === root || where.startsWith(`${root}/`);
    if (isInside && (best === null || root.length > best.worktreePath.length)) {
      best = mount;
    }
  }
  return best;
};
