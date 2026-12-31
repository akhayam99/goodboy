import type { Project } from '@goodboy/types';
import { classifyRemoteHost, projectPathFromRemoteUrl } from '../../../../shared/utils/remoteHost';
import { remoteHostNameOf } from '../../../../shared/lib/remoteHostNameOf';
import { worktreeRemoteUrl } from '../../../worktree/worktree';
import { NoPlaceError } from './NoPlaceError';

type Params = {
  readonly projects: ReadonlyArray<Project>;
  readonly host: 'github' | 'gitlab' | 'bitbucket';
  readonly gitlabHost: string | null;
};

const BITBUCKET_HOST = 'bitbucket.org';

export const repoPathsOf = async ({
  projects,
  host,
  gitlabHost,
}: Params): Promise<ReadonlyArray<string>> => {
  const remotes = await Promise.allSettled(
    projects
      .filter((project) => project.kind === 'repo' || project.remoteUrl !== undefined)
      .map(async (project) => project.remoteUrl ?? (await worktreeRemoteUrl(project.rootPath))),
  );
  const urls = remotes.flatMap((read) => (read.status === 'fulfilled' ? [read.value] : []));
  const paths = urls.flatMap((url) => {
    const kind =
      url !== null && remoteHostNameOf({ url }) === BITBUCKET_HOST
        ? 'bitbucket'
        : classifyRemoteHost(url, gitlabHost === null ? [] : [gitlabHost]);
    const path = kind === host ? projectPathFromRemoteUrl(url) : null;
    return path === null ? [] : [path];
  });
  const unique = [...new Set(paths)];
  const unread = remotes.find((read) => read.status === 'rejected');
  if (unique.length === 0 && unread !== undefined) {
    throw unread.reason;
  }
  if (unique.length === 0) {
    throw new NoPlaceError('no repository of this host in the workspace');
  }
  return unique;
};
