import type { Project, SessionId } from '@goodboy/types';
import { folderPlaceCopy } from '../../../../shared/copy/folderPlaceCopy';
import { isSamePlace } from '../../../../shared/utils/nativePath/isSamePlace';
import type { AppState } from '../../../types';
import { selectFirstLapProject } from '../../bootstrap/firstLap';
import { inPlaceFoldersOf } from '../../project-mounts/inPlaceFoldersOf';
import { projectById } from '../../projects/projectIndex';
import { FolderGone } from '../ownFailure/FolderGone';
import { TurnTargetGone } from '../ownFailure/TurnTargetGone';
import type { SendTurnInput } from '../types';
import { missingFoldersOf } from './missingFoldersOf';

type Params = Readonly<{
  state: AppState;
  sessionId: SessionId;
  folderTarget: SendTurnInput['folderTarget'];
}>;

const targetFolderOf = ({ state, folderTarget }: Omit<Params, 'sessionId'>): Project | null => {
  if (folderTarget === undefined) {
    return null;
  }
  const project = projectById(state.projects, folderTarget.projectId);
  if (project === undefined) {
    throw new TurnTargetGone({ message: 'The project of this turn is no longer here.' });
  }
  if (project.kind !== 'folder') {
    const message = folderPlaceCopy.nowOnBranches({ name: project.name });
    throw new TurnTargetGone({ message, advice: message });
  }
  if (!isSamePlace({ path: project.rootPath, other: folderTarget.path })) {
    throw new TurnTargetGone({ message: `The folder of ${project.name} moved.` });
  }
  return project;
};

export const turnFoldersOf = async ({
  state,
  sessionId,
  folderTarget,
}: Params): Promise<ReadonlyArray<Project>> => {
  const only =
    targetFolderOf({ state, folderTarget }) ?? selectFirstLapProject({ state, sessionId });
  const folders = only === null ? inPlaceFoldersOf({ state, sessionId }) : [only];
  const missing = await missingFoldersOf({ folders });
  const [first] = folders;
  if (first !== undefined && missing.includes(first)) {
    throw new FolderGone({ projectId: first.id, name: first.name });
  }
  return folders.filter((folder) => !missing.includes(folder));
};
