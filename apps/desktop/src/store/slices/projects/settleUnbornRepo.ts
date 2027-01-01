import type { Project } from '@goodboy/types';
import { setProjectPlace } from '@goodboy/db';
import { tauriDatabase } from '../../../shared/lib/db';
import { prepareLinkedFolder } from '../file-versions/prepareLinkedFolder';
import { applyProjectPlace } from '../folder-purpose/applyProjectPlace';
import type { GetFn, SetFn } from './types';

type Params = {
  readonly set: SetFn;
  readonly get: GetFn;
  readonly project: Project;
};

export const settleUnbornRepo = async ({ set, get, project }: Params): Promise<void> => {
  const place = {
    projectId: project.id,
    kind: 'folder',
    rootPath: project.rootPath,
    gitChoice: 'in-place',
    purpose: 'code',
  } as const;
  const outcome = await setProjectPlace({
    db: tauriDatabase,
    ...place,
    isRefusedWhenMounted: true,
    expected: { kind: project.kind, rootPath: project.rootPath },
  });
  if (outcome !== 'written') {
    return;
  }
  applyProjectPlace({ set, ...place });
  prepareLinkedFolder({ get, project: { ...project, kind: 'folder' } });
};
