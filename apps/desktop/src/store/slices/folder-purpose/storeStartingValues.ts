import type { FolderPurpose, ProjectId } from '@goodboy/types';
import type { FolderGitChoice } from './state';
import { storeFolderGitChoice } from './storeFolderGitChoice';
import { storeFolderPurpose } from './storeFolderPurpose';
import type { SetFn } from './types';

type Params = Readonly<{
  set: SetFn;
  projectId: ProjectId;
  gitChoice: FolderGitChoice | null;
  purpose: FolderPurpose | null;
}>;

export const storeStartingValues = ({ set, projectId, gitChoice, purpose }: Params): void => {
  if (gitChoice !== null) {
    storeFolderGitChoice({ set, projectId, choice: gitChoice });
  }
  if (purpose !== null) {
    storeFolderPurpose({ set, projectId, purpose });
  }
};
