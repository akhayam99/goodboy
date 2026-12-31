import type { Project } from '@goodboy/types';
import { setProjectPlace } from '@goodboy/db';
import { tauriDatabase } from '../../../../shared/lib/db';
import type { GetFn, SetFn } from '../../../slice-types';
import { applyProjectPlace } from '../../folder-purpose/applyProjectPlace';
import { isProjectInFirstLap } from '../firstLap';
import { bootstrapPhaseKey } from '../phase';

type Params = {
  readonly set: SetFn;
  readonly get: GetFn;
  readonly project: Project;
  readonly remoteUrl: string;
};

export const finishPublish = async ({ set, get, project, remoteUrl }: Params): Promise<void> => {
  const projectId = project.id;
  const isLap = isProjectInFirstLap({ state: get(), projectId });
  const place = {
    projectId,
    kind: 'repo',
    rootPath: project.rootPath,
    gitChoice: null,
    remoteUrl,
  } as const;
  await setProjectPlace({
    db: tauriDatabase,
    ...place,
    ...(isLap && { droppedSettingKey: bootstrapPhaseKey(projectId) }),
  });
  applyProjectPlace({ set, ...place });
  if (!isLap) {
    return;
  }
  set((state) => {
    const { [projectId]: _dropped, ...bootstrapPhase } = state.bootstrapPhase;
    return { bootstrapPhase };
  });
};
