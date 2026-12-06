import type { MountId, ProjectId, SessionProjectMount } from '@goodboy/types';
import { isBranchlessSession } from '../../../shared/utils/isBranchlessSession';

type WriteDestinationMount = Readonly<{
  kind: 'mount';
  mountId: MountId;
  projectId: ProjectId;
  projectName: string;
  mountName: string;
  branch: string;
  worktreePath: string;
  hasGit: boolean;
}>;

type WriteDestinationScratch = Readonly<{ kind: 'scratch'; path: string | null }>;

type WriteDestinationRoot = Readonly<{
  kind: 'root';
  projectId: ProjectId;
  projectName: string;
  path: string;
  branch: string | null;
}>;

export type WriteDestination =
  WriteDestinationMount | WriteDestinationScratch | WriteDestinationRoot;

type DescribeMountParams = {
  readonly mount: SessionProjectMount;
  readonly projectName: string;
};

const describeMount = ({ mount, projectName }: DescribeMountParams): WriteDestinationMount => ({
  kind: 'mount',
  mountId: mount.mountId,
  projectId: mount.projectId,
  projectName,
  mountName: mount.mountName,
  branch: mount.branch,
  worktreePath: mount.worktreePath,
  hasGit: !isBranchlessSession({ branch: mount.branch }),
});

type ResolveParams = {
  readonly mount: SessionProjectMount | null;
  readonly projectName: string | null;
  readonly scratchPath: string | null;
  readonly root?: Omit<WriteDestinationRoot, 'kind'> | null;
};

export const resolveWriteDestination = ({
  mount,
  projectName,
  scratchPath,
  root = null,
}: ResolveParams): WriteDestination => {
  if (mount !== null) {
    return describeMount({ mount, projectName: projectName ?? mount.mountName });
  }
  if (root !== null) {
    return { kind: 'root', ...root };
  }
  return { kind: 'scratch', path: scratchPath };
};

type DisplayNameParams = {
  readonly projectName: string;
  readonly mountName: string;
};

export const mountDisplayName = ({ projectName, mountName }: DisplayNameParams): string =>
  mountName === projectName ? projectName : `${projectName} / ${mountName}`;
