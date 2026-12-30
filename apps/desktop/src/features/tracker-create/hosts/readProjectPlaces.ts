import type { WorkspaceId } from '@goodboy/types';
import { classifyRemoteHost, projectPathFromRemoteUrl } from '../../../shared/utils/remoteHost';
import { useAppStore } from '../../../store';
import { worktreeRemoteUrl } from '../../worktree/worktree';
import type { TaskHost, TaskPlace } from '../trackerCreateTypes';

type Params = {
  readonly host: TaskHost;
  readonly workspaceId: WorkspaceId;
};

export const readProjectPlaces = async ({
  host,
  workspaceId,
}: Params): Promise<ReadonlyArray<TaskPlace>> => {
  if (host.id !== 'github') {
    return [];
  }
  const projects = useAppStore
    .getState()
    .projects.filter((project) => project.workspaceId === workspaceId);
  const reads = await Promise.allSettled(
    projects.map(({ rootPath }) => worktreeRemoteUrl(rootPath)),
  );
  const paths = reads
    .map((read) => (read.status === 'fulfilled' ? read.value : null))
    .filter((url) => classifyRemoteHost(url, []) === 'github')
    .map((url) => projectPathFromRemoteUrl(url))
    .filter((path) => path !== null);
  return [...new Set(paths)].map((path) => ({ id: path, name: path, isPublic: null }));
};
