import { projectIdOfPlace } from '@goodboy/core/auto';
import { fileVersionsFolderListTurns } from '../../../../features/file-versions/fileVersions';
import type { GetFn } from '../../../slice-types';
import { projectById } from '../../../slices/projects/projectIndex';
import type { ReadSessionChangesParams, SessionChanges } from '../mount/placePorts';
import { netFolderChangesOf } from './netFolderChangesOf';

type Params = ReadSessionChangesParams & Readonly<{ get: GetFn }>;

const UNREAD: SessionChanges = { kind: 'unread' };

export const readSessionChanges = async ({
  get,
  sessionId,
  placeId,
}: Params): Promise<SessionChanges> => {
  const projectId = projectIdOfPlace({ placeId });
  const project = projectId === null ? null : projectById(get().projects, projectId);
  if (project == null) {
    return UNREAD;
  }
  return fileVersionsFolderListTurns({ folderPath: project.rootPath, sessionId }).then(
    (turns): SessionChanges => ({
      kind: 'read',
      files: netFolderChangesOf({ turns }).map(({ path, change }) => ({ path, change })),
    }),
    () => UNREAD,
  );
};
