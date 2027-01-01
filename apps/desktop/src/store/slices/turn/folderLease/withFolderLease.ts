import type { ProjectId } from '@goodboy/types';
import { projectById } from '../../projects/projectIndex';
import type { GetFn } from '../types';
import { holdFolderPath, type FolderLease, type FolderLeaseOutcome } from './holdFolderPath';

type Params<T> = Readonly<{
  get: GetFn;
  projectId: ProjectId;
  holder: string;
  run: (lease: FolderLease) => Promise<T>;
}>;

export const withFolderLease = async <T>({
  get,
  projectId,
  holder,
  run,
}: Params<T>): Promise<FolderLeaseOutcome<T>> => {
  const project = projectById(get().projects, projectId);
  if (project === undefined) {
    throw new Error('This project is no longer in the workspace.');
  }
  return holdFolderPath({ get, path: project.rootPath, folderName: project.name, holder, run });
};
