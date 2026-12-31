import { AUTO_SEED_SESSION } from '@goodboy/db/test-helpers/auto-seeds';
import type { FolderTurnManifest } from '../../../../features/file-versions/fileVersions';

type FolderChange = FolderTurnManifest['changes'][number];

type ChangeParams = Readonly<{
  path: string;
  change?: FolderChange['change'];
  beforeHash: string | null;
  afterHash: string | null;
}>;

export const aFolderChange = ({
  path,
  change = 'modified',
  beforeHash,
  afterHash,
}: ChangeParams): FolderChange => ({
  relativePath: path,
  change,
  beforeHash,
  afterHash,
  beforeSizeBytes: beforeHash === null ? null : 10,
  afterSizeBytes: afterHash === null ? null : 10,
  versionId: null,
  storedName: null,
  isPruned: false,
});

type TurnParams = Readonly<{
  runId: string;
  finishedAtMs?: number;
  folderPath?: string;
  changes: ReadonlyArray<FolderChange>;
}>;

export const aFolderTurn = ({
  runId,
  finishedAtMs = 10,
  folderPath = '/work/harborline-site',
  changes,
}: TurnParams): FolderTurnManifest => ({
  version: 1,
  sessionId: AUTO_SEED_SESSION,
  runId,
  folderId: 'project-harborline',
  folderPath,
  kind: 'turn',
  restoresRunId: null,
  startedAtMs: 1,
  finishedAtMs,
  changes,
  skipped: [],
});
