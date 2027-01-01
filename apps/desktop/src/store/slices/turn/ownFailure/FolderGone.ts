import type { ProjectId } from '@goodboy/types';
import { folderPlaceCopy } from '../../../../shared/copy/folderPlaceCopy';

type Params = {
  readonly projectId: ProjectId;
  readonly name: string;
};

export class FolderGone extends Error {
  readonly projectId: ProjectId;

  constructor({ projectId, name }: Params) {
    super(folderPlaceCopy.folderGone({ name }));
    this.name = 'FolderGone';
    this.projectId = projectId;
  }
}
