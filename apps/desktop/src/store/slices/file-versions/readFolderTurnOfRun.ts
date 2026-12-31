import type { ProjectId, ProviderRunId, SessionId } from '@goodboy/types';
import {
  fileVersionsFolderListStaged,
  fileVersionsFolderListTurns,
  type FolderTurnManifest,
} from '../../../features/file-versions/fileVersions';
import { projectById } from '../projects/projectIndex';
import type { GetFn } from './types';

type Deps = Readonly<{
  get: GetFn;
}>;

type Params = Readonly<{
  projectId: ProjectId;
  sessionId: SessionId;
  runId: ProviderRunId;
}>;

export type FolderTurnOfRun =
  | Readonly<{ kind: 'saved'; turn: FolderTurnManifest }>
  | Readonly<{ kind: 'unchanged' }>
  | Readonly<{ kind: 'unsaved' }>;

const UNSAVED: FolderTurnOfRun = { kind: 'unsaved' };

export const readFolderTurnOfRun =
  ({ get }: Deps) =>
  async ({ projectId, sessionId, runId }: Params): Promise<FolderTurnOfRun> => {
    const project = projectById(get().projects, projectId);
    if (project === undefined || get().folderCaptureFailures[runId] !== undefined) {
      return UNSAVED;
    }
    try {
      const turns = await fileVersionsFolderListTurns({ folderPath: project.rootPath, sessionId });
      const turn = turns.find((candidate) => candidate.runId === runId);
      if (turn !== undefined) {
        return { kind: 'saved', turn };
      }
      const staged = await fileVersionsFolderListStaged();
      return staged.some((run) => run.runId === runId) ? UNSAVED : { kind: 'unchanged' };
    } catch (error) {
      console.warn('reading the saved turn of a run failed', error);
      return UNSAVED;
    }
  };
