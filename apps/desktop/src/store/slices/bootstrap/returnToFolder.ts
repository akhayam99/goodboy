import type { Project } from '@goodboy/types';
import { setProjectPlace } from '@goodboy/db';
import { tauriDatabase } from '../../../shared/lib/db';
import type { GetFn, SetFn } from '../../slice-types';
import { prepareLinkedFolder } from '../file-versions/prepareLinkedFolder';
import { applyProjectPlace } from '../folder-purpose/applyProjectPlace';
import { bootstrapPhaseKey } from './phase';

type Params = {
  readonly set: SetFn;
  readonly get: GetFn;
  readonly project: Project;
};

export const returnToFolder = async ({ set, get, project }: Params): Promise<void> => {
  const place = {
    projectId: project.id,
    kind: 'folder',
    rootPath: project.rootPath,
    gitChoice: 'in-place',
    purpose: 'code',
  } as const;
  await setProjectPlace({
    db: tauriDatabase,
    ...place,
    droppedSettingKey: bootstrapPhaseKey(project.id),
  });
  applyProjectPlace({ set, ...place });
  set((state) => {
    const { [project.id]: _dropped, ...bootstrapPhase } = state.bootstrapPhase;
    return { bootstrapPhase };
  });
  prepareLinkedFolder({ get, project: { ...project, kind: 'folder' } });
};
