import type { Project } from '@goodboy/types';
import { classifyRemoteHost, projectPathFromRemoteUrl } from '../../../shared/utils/remoteHost';

type Params = { readonly projects: ReadonlyArray<Project> };

export type MailProjectRef = {
  readonly project: Project;
  readonly repo: string;
};

export const mailProjectsOf = ({ projects }: Params): ReadonlyArray<MailProjectRef> =>
  projects.flatMap((project) => {
    const url = project.remoteUrl ?? null;
    const host = classifyRemoteHost(url, []);
    const path = projectPathFromRemoteUrl(url);
    if (path === null || (host !== 'github' && host !== 'gitlab')) {
      return [];
    }
    return [{ project, repo: `${host}:${path}` }];
  });
