import type { Project } from '@goodboy/types';
import { readFolderPresence } from '../../../../features/file-versions/readFolderPresence';

type Params = Readonly<{
  folders: ReadonlyArray<Project>;
}>;

export const missingFoldersOf = async ({ folders }: Params): Promise<ReadonlyArray<Project>> => {
  const presences = await Promise.all(
    folders.map((folder) => readFolderPresence({ folderPath: folder.rootPath })),
  );
  return folders.filter((_, index) => presences[index] === 'missing');
};
