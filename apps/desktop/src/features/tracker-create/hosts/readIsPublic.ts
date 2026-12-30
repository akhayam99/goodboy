import { runJson } from '@goodboy/core/github';
import type { WorkspaceId } from '@goodboy/types';
import { tauriGhRunner } from '../../integrations/github/github';
import type { TaskPlace } from '../trackerCreateTypes';

type Params = {
  readonly workspaceId: WorkspaceId;
  readonly place: TaskPlace;
};

type Repository = {
  readonly visibility?: unknown;
};

export const readIsPublic = async ({ workspaceId, place }: Params): Promise<boolean | null> => {
  const { visibility } = await runJson<Repository>({
    runner: tauriGhRunner,
    args: ['repo', 'view', place.id, '--json', 'visibility'],
    opts: { workspaceId },
    shape: 'object',
  });
  return typeof visibility === 'string' ? visibility.toLowerCase() === 'public' : null;
};
