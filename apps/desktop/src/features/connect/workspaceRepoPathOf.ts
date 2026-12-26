import type { Project, WorkspaceId } from '@goodboy/types';
import { remoteHostNameOf } from '../../shared/lib/remoteHostNameOf';
import { projectPathFromRemoteUrl } from '../../shared/utils/remoteHost';

type Params = {
  readonly projects: ReadonlyArray<Project>;
  readonly workspaceId: WorkspaceId;
  readonly host: string;
};

export const workspaceRepoPathOf = ({ projects, workspaceId, host }: Params): string | null => {
  const wanted = remoteHostNameOf({ url: host });
  const [project] = projects.filter(
    (candidate) =>
      candidate.workspaceId === workspaceId &&
      remoteHostNameOf({ url: candidate.remoteUrl ?? '' }) === wanted,
  );
  return projectPathFromRemoteUrl(project?.remoteUrl ?? null);
};
