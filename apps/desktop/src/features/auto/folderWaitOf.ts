import type { AutoDelegation } from '@goodboy/db';
import type { AutoTreeView } from '../../store/slices/auto-view/state';
import { delegationMountIdOf } from './delegationMountIdOf';
import { folderHolderOf } from './folderHolderOf';

export type FolderWait =
  Readonly<{ kind: 'preparing' }> | Readonly<{ kind: 'held'; holder: AutoDelegation }>;

type Params = {
  readonly delegation: AutoDelegation;
  readonly view: Pick<AutoTreeView, 'delegations' | 'preparingMountIds'>;
};

export const folderWaitOf = ({ delegation, view }: Params): FolderWait | null => {
  if (delegation.state !== 'accepted') {
    return null;
  }
  const holder = folderHolderOf({ delegation, delegations: view.delegations });
  if (holder !== null) {
    return { kind: 'held', holder };
  }
  const mountId = delegationMountIdOf({ delegation });
  return mountId !== null && view.preparingMountIds?.includes(mountId) === true
    ? { kind: 'preparing' }
    : null;
};
