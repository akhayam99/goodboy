import type { AutoDelegation } from '@goodboy/db';
import {
  brandId,
  type Agent,
  type MountId,
  type ProjectId,
  type SessionMountView,
} from '@goodboy/types';
import type { AutoTreeView } from '../../store/slices/auto-view/state';
import { delegationMountIdOf } from '../auto/delegationMountIdOf';
import { branchHolderOf } from './branchHolderOf';
import { currentMountIdOf } from './currentMountIdOf';
import { delegationPlaceOf } from './delegationPlaceOf';
import { NO_TOUCHED_MOUNT_IDS, type TouchedMountIds } from './touchedMountIdsOf';

type Params = {
  readonly agents: ReadonlyArray<Agent>;
  readonly autoViews: ReadonlyArray<AutoTreeView>;
  readonly mounts: ReadonlyArray<SessionMountView>;
  readonly touchedMountIds?: TouchedMountIds;
};

type UnplacedParams = {
  readonly agent: Agent;
};

const isUnplacedAgent = ({ agent }: UnplacedParams): boolean =>
  agent.mountId == null && agent.branch === undefined;

type MovedParams = UnplacedParams & {
  readonly mounts: ReadonlyArray<SessionMountView>;
};

const currentOf = ({ agent, mounts }: MovedParams): MountId | null =>
  agent.mountId == null ? null : currentMountIdOf({ mountId: agent.mountId, mounts });

const isMovedAgent = ({ agent, mounts }: MovedParams): boolean => {
  const current = currentOf({ agent, mounts });
  return current !== null && current !== agent.mountId;
};

type KnownParams = {
  readonly value: string | null;
  readonly mounts: ReadonlyArray<SessionMountView>;
};

const knownMountIdOf = ({ value, mounts }: KnownParams): MountId | null =>
  value === null ? null : (mounts.find((mount) => mount.id === value)?.id ?? null);

type SentPlace = Readonly<Pick<Agent, 'mountId' | 'projectId' | 'branch'>>;

type SentParams = {
  readonly delegation: AutoDelegation;
  readonly mounts: ReadonlyArray<SessionMountView>;
};

const sentPlaceOf = ({ delegation, mounts }: SentParams): SentPlace | null => {
  const mountId = delegationMountIdOf({ delegation });
  const place = delegationPlaceOf({ delegation });
  if (place === null) {
    const known = knownMountIdOf({ value: mountId, mounts });
    return known === null ? null : { mountId: known };
  }
  const holderId = branchHolderOf({ place, mounts, mountId });
  return {
    projectId: brandId<ProjectId>({ value: place.projectId }),
    branch: place.branch,
    ...(holderId !== null && { mountId: holderId }),
  };
};

type LeadParams = {
  readonly autoViews: ReadonlyArray<AutoTreeView>;
  readonly mounts: ReadonlyArray<SessionMountView>;
};

const sentPlacesOf = ({ autoViews, mounts }: LeadParams): ReadonlyMap<string, SentPlace> => {
  const sentPlaces = new Map<string, SentPlace>();
  for (const view of autoViews) {
    for (const delegation of view.delegations) {
      const place = sentPlaceOf({ delegation, mounts });
      if (place !== null) {
        sentPlaces.set(delegation.childAgentId, place);
      }
    }
  }
  return sentPlaces;
};

export const placedAgentsOf = ({
  agents,
  autoViews,
  mounts,
  touchedMountIds = NO_TOUCHED_MOUNT_IDS,
}: Params): ReadonlyArray<Agent> => {
  if (!agents.some((agent) => isUnplacedAgent({ agent }) || isMovedAgent({ agent, mounts }))) {
    return agents;
  }
  const sentPlaces = sentPlacesOf({ autoViews, mounts });
  return agents.map((agent) => {
    if (!isUnplacedAgent({ agent })) {
      const current = currentOf({ agent, mounts });
      return current === null || current === agent.mountId ? agent : { ...agent, mountId: current };
    }
    const sent = sentPlaces.get(agent.id);
    if (sent !== undefined) {
      return { ...agent, ...sent };
    }
    const mountId = (touchedMountIds.get(agent.id) ?? []).find((candidate) =>
      mounts.some((mount) => mount.id === candidate),
    );
    return mountId === undefined ? agent : { ...agent, mountId };
  });
};
