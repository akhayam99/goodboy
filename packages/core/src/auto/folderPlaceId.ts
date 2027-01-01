import type { ProjectId } from '@goodboy/types';

export type FolderPlaceId = `folder:${string}`;

type Params = Readonly<{
  projectId: ProjectId;
}>;

export const folderPlaceIdOf = ({ projectId }: Params): FolderPlaceId => `folder:${projectId}`;
