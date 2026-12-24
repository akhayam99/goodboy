import type { Agent, MountId, SessionMountView } from '@goodboy/types';
import type { AutoTreeView } from '../../store/slices/auto-view/state';
import { delegationMountIdOf } from '../auto/delegationMountIdOf';
import { currentMountIdOf } from './currentMountIdOf';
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

type LeadParams = {
  readonly autoViews: ReadonlyArray<AutoTreeView>;
  readonly mounts: ReadonlyArray<SessionMountView>;
};

const leadMountsOf = ({ autoViews, mounts }: LeadParams): ReadonlyMap<string, MountId> => {
  const leadMounts = new Map<string, MountId>();
  for (const view of autoViews) {
    for (const delegation of view.delegations) {
      const child = knownMountIdOf({ value: delegationMountIdOf({ delegation }), mounts });
      if (child !== null) {
        leadMounts.set(delegation.childAgentId, child);
      }
    }
  }
  return leadMounts;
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
  const leadMounts = leadMountsOf({ autoViews, mounts });
  return agents.map((agent) => {
    if (!isUnplacedAgent({ agent })) {
      const current = currentOf({ agent, mounts });
      return current === null || current === agent.mountId ? agent : { ...agent, mountId: current };
    }
    const touched = (touchedMountIds.get(agent.id) ?? []).find(
      (candidate) => knownMountIdOf({ value: candidate, mounts }) !== null,
    );
    const mountId = leadMounts.get(agent.id) ?? touched ?? null;
    return mountId === null ? agent : { ...agent, mountId };
  });
};
