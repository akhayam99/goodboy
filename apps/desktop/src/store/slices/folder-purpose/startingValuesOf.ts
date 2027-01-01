import type { insertWorkspaceWithProjects } from '@goodboy/db';
import type { FolderPurpose, ProjectId } from '@goodboy/types';
import type { FolderGitChoice } from './state';

type ProjectValues = Parameters<typeof insertWorkspaceWithProjects>[0]['projectValues'];

type Params = Readonly<{
  projectId: ProjectId;
  gitChoice: FolderGitChoice | null;
  purpose: FolderPurpose | null;
}>;

export const startingValuesOf = ({ projectId, gitChoice, purpose }: Params): ProjectValues => [
  ...(purpose === null ? [] : [{ projectId, key: 'folder.purpose', value: purpose } as const]),
  ...(gitChoice === null ? [] : [{ projectId, key: 'folder.git', value: gitChoice } as const]),
];
