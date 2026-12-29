import type { OwnedMount } from './ownedMountsOf';
import { isPathInside } from '../../shared/utils/nativePath/isPathInside';

type Params = {
  readonly mounts: ReadonlyArray<OwnedMount>;
  readonly sessionId: string | null;
  readonly path: string | null;
};

export const mountContaining = ({ mounts, sessionId, path }: Params): OwnedMount | null => {
  if (path === null || path === '') {
    return null;
  }
  let best: OwnedMount | null = null;
  for (const mount of mounts) {
    if (sessionId !== null && mount.sessionId !== sessionId) {
      continue;
    }
    const isInside = isPathInside({ path, root: mount.worktreePath });
    if (isInside && (best === null || mount.worktreePath.length > best.worktreePath.length)) {
      best = mount;
    }
  }
  return best;
};
