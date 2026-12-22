import {
  brandId,
  type Agent,
  type AgentId,
  type MountId,
  type ProjectId,
  type SessionMountView,
} from '@goodboy/types';
import { projectById } from '../../store/slices/projects/projectIndex';
import { inheritedMountIdOf } from '../../store/slices/workflows/runMount/inheritedMountIdOf';
import { NO_TOUCHED_MOUNT_IDS, type TouchedMountIds } from './touchedMountIdsOf';

export type WorkBranch = Readonly<{
  mountId: MountId;
  projectId: ProjectId;
  projectName: string;
  branch: string;
  worktreePath: string | null;
}>;

export type WorkBranchProject = Readonly<{
  id: ProjectId;
  name: string;
}>;

type Params = {
  readonly agentIds: ReadonlyArray<AgentId>;
  readonly agents: ReadonlyArray<Agent>;
  readonly mounts: ReadonlyArray<SessionMountView>;
  readonly projects: ReadonlyArray<WorkBranchProject>;
  readonly isDetachedIncluded?: boolean;
  readonly touchedMountIds?: TouchedMountIds;
};

type MountParams = {
  readonly agent: Agent;
  readonly agents: ReadonlyArray<Agent>;
};

const stepMountIdOf = ({ agent, agents }: MountParams): MountId | null =>
  agent.mountId ?? inheritedMountIdOf({ agents, workflowRunId: agent.workflowRunId ?? null });

type MountBranchParams = {
  readonly mountId: MountId;
  readonly mounts: ReadonlyArray<SessionMountView>;
  readonly projects: ReadonlyArray<WorkBranchProject>;
  readonly isDetachedIncluded?: boolean;
};

export const workBranchOf = ({
  mountId,
  mounts,
  projects,
  isDetachedIncluded,
}: MountBranchParams): WorkBranch | null => {
  const mount = mounts.find((candidate) => candidate.id === mountId);
  if (mount === undefined || (!mount.isAttached && isDetachedIncluded !== true)) {
    return null;
  }
  const project = projectById(projects, mount.projectId);
  return {
    mountId,
    projectId: mount.projectId,
    projectName: project?.name ?? mount.mountName,
    branch: mount.branch,
    worktreePath: mount.worktreePath,
  };
};

type RecordedParams = {
  readonly agent: Agent;
  readonly mounts: ReadonlyArray<SessionMountView>;
  readonly projects: ReadonlyArray<WorkBranchProject>;
  readonly isDetachedIncluded?: boolean;
};

const recordedBranchOf = ({
  agent,
  mounts,
  projects,
  isDetachedIncluded,
}: RecordedParams): WorkBranch | null => {
  const { branch, projectId } = agent;
  if (branch === undefined || projectId === undefined) {
    return null;
  }
  const holders = mounts.filter(
    (mount) => mount.projectId === projectId && mount.branch === branch,
  );
  const holder = holders.find((mount) => mount.id === agent.mountId) ?? holders[0];
  if (holder !== undefined) {
    return workBranchOf({ mountId: holder.id, mounts, projects, isDetachedIncluded });
  }
  if (isDetachedIncluded !== true) {
    return null;
  }
  return {
    mountId: brandId<MountId>({ value: `gone:${projectId}:${branch}` }),
    projectId,
    projectName: projectById(projects, projectId)?.name ?? '',
    branch,
    worktreePath: null,
  };
};

export const workBranchesOf = ({
  agentIds,
  agents,
  mounts,
  projects,
  isDetachedIncluded,
  touchedMountIds = NO_TOUCHED_MOUNT_IDS,
}: Params): ReadonlyArray<WorkBranch> => {
  const head = agents.find((agent) => agent.id === agentIds[0]);
  const found = new Map<string, WorkBranch>();
  const isHeadRecorded =
    head !== undefined && head.branch !== undefined && head.projectId !== undefined;
  if (head !== undefined && isHeadRecorded) {
    const own = recordedBranchOf({ agent: head, mounts, projects, isDetachedIncluded });
    if (own !== null) {
      found.set(own.mountId, own);
    }
  }
  const members = new Set<string>(agentIds);
  for (const agent of agents) {
    if (!members.has(agent.id)) {
      continue;
    }
    const stepMountId =
      isHeadRecorded && agent.id === head?.id ? null : stepMountIdOf({ agent, agents });
    const isOwnMountKnown =
      stepMountId !== null && mounts.some((mount) => mount.id === stepMountId);
    if (agent.id !== head?.id && !isOwnMountKnown) {
      const recorded = recordedBranchOf({ agent, mounts, projects, isDetachedIncluded });
      if (recorded !== null && !found.has(recorded.mountId)) {
        found.set(recorded.mountId, recorded);
      }
    }
    const mountIds = [
      ...(stepMountId === null ? [] : [stepMountId]),
      ...(touchedMountIds.get(agent.id) ?? []),
    ];
    for (const mountId of mountIds) {
      if (found.has(mountId)) {
        continue;
      }
      const branch = workBranchOf({ mountId, mounts, projects, isDetachedIncluded });
      if (branch !== null) {
        found.set(mountId, branch);
      }
    }
  }
  return [...found.values()];
};
