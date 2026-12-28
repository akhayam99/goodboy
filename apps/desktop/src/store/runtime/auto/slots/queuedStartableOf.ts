import { AUTO_SUBSTEPS_PER_PARENT, substepLinkOf } from '@goodboy/core/auto';
import type { AutoDelegation } from '@goodboy/db';
import { folderPathOf } from '../../../../features/auto/folderPathOf';

type Params = {
  readonly open: ReadonlyArray<AutoDelegation>;
  readonly liveIds: ReadonlySet<string>;
  readonly launching: ReadonlySet<string>;
};

export const queuedStartableOf = ({
  open,
  liveIds,
  launching,
}: Params): ReadonlyArray<AutoDelegation> => {
  const pausedIds = new Set<string>(
    open.filter((delegation) => delegation.state === 'paused').map((delegation) => delegation.id),
  );
  const busyHelpers = new Map<string, number>();
  const heldFolders = new Set<string>();
  for (const delegation of open) {
    const isLive = delegation.state !== 'accepted' && liveIds.has(delegation.id);
    if (!isLive && !launching.has(delegation.id)) {
      continue;
    }
    const parent = substepLinkOf({ request: delegation.request });
    if (parent !== null) {
      busyHelpers.set(parent.delegationId, (busyHelpers.get(parent.delegationId) ?? 0) + 1);
    }
    const folder = folderPathOf({ delegation });
    if (folder !== null) {
      heldFolders.add(folder);
    }
  }
  return open.filter((delegation) => {
    if (delegation.state !== 'accepted' || launching.has(delegation.id)) {
      return false;
    }
    const folder = folderPathOf({ delegation });
    if (folder !== null && heldFolders.has(folder)) {
      return false;
    }
    const parent = substepLinkOf({ request: delegation.request });
    const busy = parent === null ? 0 : (busyHelpers.get(parent.delegationId) ?? 0);
    if (
      parent !== null &&
      (!pausedIds.has(parent.delegationId) || busy >= AUTO_SUBSTEPS_PER_PARENT)
    ) {
      return false;
    }
    if (parent !== null) {
      busyHelpers.set(parent.delegationId, busy + 1);
    }
    if (folder !== null) {
      heldFolders.add(folder);
    }
    return true;
  });
};
