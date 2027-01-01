import type { Project } from '@goodboy/types';
import type { FolderPresence } from '../../../features/file-versions/readFolderPresence';
import { projectById } from '../projects/projectIndex';
import type { FolderGitDeps } from './types';

type Params = FolderGitDeps & {
  readonly project: Project;
  readonly presence: FolderPresence;
};

export const storeFolderPresence = ({ set, get, project, presence }: Params): void => {
  if (projectById(get().projects, project.id)?.rootPath !== project.rootPath) {
    return;
  }
  set((state) => ({ folderPresence: { ...state.folderPresence, [project.id]: presence } }));
};
