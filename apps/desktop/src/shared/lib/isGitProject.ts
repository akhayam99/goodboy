import type { FolderGitProbe, Project } from '@goodboy/types';

type Params = {
  readonly project: Pick<Project, 'kind'>;
  readonly probe: FolderGitProbe | undefined;
};

export const isGitProject = ({ project, probe }: Params): boolean =>
  project.kind === 'repo' || probe?.state === 'tracked' || probe?.state === 'empty';
