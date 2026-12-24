import type { Agent, AgentId, MountId, SessionMountView } from '@goodboy/types';
import type { AutoTreeView } from '../../store/slices/auto-view/state';
import { delegationMountIdOf } from '../auto/delegationMountIdOf';
import { branchHolderOf, type BranchPlace } from './branchHolderOf';
import { currentMountIdOf } from './currentMountIdOf';
import { delegationPlaceOf } from './delegationPlaceOf';
import { NO_TOUCHED_MOUNT_IDS, type TouchedMountIds } from './touchedMountIdsOf';

type Params = {
  readonly agents: ReadonlyArray<Agent>;
  readonly autoViews: ReadonlyArray<AutoTreeView>;
  readonly mounts: ReadonlyArray<SessionMountView>;
  readonly touchedMountIds?: TouchedMountIds;
};

type ViewsParams = Pick<Params, 'autoViews'>;

type WorkedParams = {
  readonly agentId: AgentId;
  readonly mountId: MountId | null;
};

const placesOf = ({ autoViews }: ViewsParams): ReadonlyMap<string, BranchPlace> => {
  const places = new Map<string, BranchPlace>();
  for (const delegation of autoViews.flatMap((view) => view.delegations)) {
    const mountId = delegationMountIdOf({ delegation });
    const place = delegationPlaceOf({ delegation });
    if (mountId !== null && place !== null) {
      places.set(mountId, place);
    }
  }
  return places;
};

export const workedMountIdsOf = ({
  agents,
  autoViews,
  mounts,
  touchedMountIds = NO_TOUCHED_MOUNT_IDS,
}: Params): TouchedMountIds => {
  const placeByMountId = placesOf({ autoViews });
  const worked = new Map<AgentId, Array<MountId>>();
  const add = ({ agentId, mountId }: WorkedParams) => {
    const known = worked.get(agentId) ?? [];
    if (mountId !== null && !known.includes(mountId)) {
      worked.set(agentId, [...known, mountId]);
    }
  };
  for (const agent of agents) {
    for (const mountId of touchedMountIds.get(agent.id) ?? []) {
      add({ agentId: agent.id, mountId: currentMountIdOf({ mountId, mounts, placeByMountId }) });
    }
  }
  for (const delegation of autoViews.flatMap((view) => view.delegations)) {
    const mountId = delegationMountIdOf({ delegation });
    const place = delegationPlaceOf({ delegation });
    if (place !== null) {
      add({
        agentId: delegation.childAgentId,
        mountId: branchHolderOf({ place, mounts, mountId }),
      });
      continue;
    }
    if (mountId !== null) {
      add({ agentId: delegation.childAgentId, mountId: currentMountIdOf({ mountId, mounts }) });
    }
  }
  return worked.size === 0 ? NO_TOUCHED_MOUNT_IDS : worked;
};
