import type { Agent, AgentId, MountId, SessionMountView } from '@goodboy/types';
import type { AutoTreeView } from '../../store/slices/auto-view/state';
import { textField } from '../auto/chat/readJson';
import { delegationMountIdOf } from '../auto/delegationMountIdOf';
import { currentMountIdOf, type MountPlace } from './currentMountIdOf';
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
  readonly mountId: string;
};

const placesOf = ({ autoViews }: ViewsParams): ReadonlyMap<string, MountPlace> => {
  const places = new Map<string, MountPlace>();
  for (const { target } of autoViews.flatMap((view) => view.delegations)) {
    const mountId = textField({ source: target, key: 'mountId' });
    const projectId = textField({ source: target, key: 'projectId' });
    const branch = textField({ source: target, key: 'branch' });
    if (mountId !== null && projectId !== null && branch !== null) {
      places.set(mountId, { projectId, branch });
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
    const current = currentMountIdOf({ mountId, mounts, placeByMountId });
    const known = worked.get(agentId) ?? [];
    if (current !== null && !known.includes(current)) {
      worked.set(agentId, [...known, current]);
    }
  };
  for (const agent of agents) {
    for (const mountId of touchedMountIds.get(agent.id) ?? []) {
      add({ agentId: agent.id, mountId });
    }
  }
  for (const view of autoViews) {
    for (const delegation of view.delegations) {
      const mountId = delegationMountIdOf({ delegation });
      if (mountId !== null) {
        add({ agentId: delegation.childAgentId, mountId });
      }
    }
  }
  return worked.size === 0 ? NO_TOUCHED_MOUNT_IDS : worked;
};
