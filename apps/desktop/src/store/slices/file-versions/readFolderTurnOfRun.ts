import type { ProjectId, ProviderRunId, SessionId } from '@goodboy/types';
import type { FolderTurnManifest } from '../../../features/file-versions/fileVersions';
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

export const readFolderTurnOfRun =
  ({ get }: Deps) =>
  ({ projectId, sessionId, runId }: Params): Promise<FolderTurnOfRun> =>
    Promise.reject(new Error('not built yet', { cause: { get, projectId, sessionId, runId } }));
