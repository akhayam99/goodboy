import type { ProjectId } from '@goodboy/types';
import { getProjectById, listSettingsWithPrefix, setProjectPlace } from '@goodboy/db';
import { tauriDatabase } from '../../../shared/lib/db';
import type { GetFn } from '../../slice-types';
import { CHECK_STATE } from '../notifications/errorRecovery';
import { bootstrapPhasePrefix, parseBootstrapPhase, projectIdOfPhaseKey } from './phase';

type Params = {
  readonly get: GetFn;
};

type ConvertParams = {
  readonly projectId: ProjectId;
  readonly settingKey: string;
};

const convertOne = async ({ projectId, settingKey }: ConvertParams): Promise<void> => {
  const project = await getProjectById({ db: tauriDatabase, id: projectId });
  if (project === null) {
    return;
  }
  await setProjectPlace({
    db: tauriDatabase,
    projectId,
    kind: 'folder',
    rootPath: project.rootPath,
    gitChoice: 'in-place',
    purpose: 'code',
    droppedSettingKey: settingKey,
  });
};

export const convertFirstLaps = async ({ get }: Params): Promise<void> => {
  const rows = await listSettingsWithPrefix(tauriDatabase, bootstrapPhasePrefix());
  for (const row of rows) {
    const projectId = projectIdOfPhaseKey(row.key);
    if (projectId === null || parseBootstrapPhase(row.value)?.stage !== 'first-lap') {
      continue;
    }
    await convertOne({ projectId, settingKey: row.key }).catch((error: unknown) =>
      get().reportError({
        recovery: CHECK_STATE,
        title: "A new project couldn't be set to work in its folder",
        error,
        severity: 'warning',
        coalesceKey: `boot:first-lap:${projectId}`,
      }),
    );
  }
};
