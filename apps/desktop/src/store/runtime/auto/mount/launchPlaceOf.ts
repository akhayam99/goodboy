import { pickAutoMount, type AutoDelegationRole } from '@goodboy/core/auto';
import type { SessionId } from '@goodboy/types';
import { folderPlaceCopy } from '../../../../shared/copy/folderPlaceCopy';
import type { AutoPorts } from '../ports';

export type LaunchPlace =
  Readonly<{ kind: 'ready'; path: string }> | Readonly<{ kind: 'lost'; message: string }>;

type Params = Readonly<{
  ports: Pick<AutoPorts, 'loadMounts'>;
  sessionId: SessionId;
  role: AutoDelegationRole;
  placeId: string;
  name: string;
}>;

export const launchPlaceOf = async ({
  ports,
  sessionId,
  role,
  placeId,
  name,
}: Params): Promise<LaunchPlace> => {
  const place = (await ports.loadMounts({ sessionId })).find((mount) => mount.id === placeId);
  if (place === undefined || place.worktreePath === null) {
    return { kind: 'lost', message: folderPlaceCopy.nowOnBranches({ name }) };
  }
  const picked = pickAutoMount({
    role,
    requested: placeId,
    mounts: [place],
    primaryMountId: null,
  });
  return picked.kind === 'refused'
    ? { kind: 'lost', message: picked.message }
    : { kind: 'ready', path: place.worktreePath };
};
