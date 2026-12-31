import { folderPlaceIdOf, type PickableMount } from '@goodboy/core/auto';
import type { SessionId } from '@goodboy/types';
import type { AppState } from '../../../types';
import { inPlaceFoldersOf } from '../inPlaceFoldersOf';
import { placeDiskStateOf } from './placeDiskStateOf';

type Params = Readonly<{
  state: Pick<AppState, 'sessions' | 'projects' | 'sessionProjectMounts'>;
  sessionId: SessionId;
}>;

export const folderPlacesOf = async ({
  state,
  sessionId,
}: Params): Promise<ReadonlyArray<PickableMount>> =>
  Promise.all(
    inPlaceFoldersOf({ state, sessionId })
      .filter((project) => project.disconnectedAt === undefined)
      .map(async (project) => ({
        id: folderPlaceIdOf({ projectId: project.id }),
        mountName: project.name,
        branch: '',
        projectId: project.id,
        worktreePath: project.rootPath,
        revision: 0,
        isAttached: true,
        diskState: await placeDiskStateOf({ folderPath: project.rootPath }),
        setupFact: null,
      })),
  );
