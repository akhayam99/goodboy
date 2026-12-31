import type { SessionId } from '@goodboy/types';
import {
  fileVersionsFolderRestore,
  type FolderRestoreResult,
} from '../../../features/file-versions/fileVersions';
import type { SliceDeps } from '../../slice-types';
import { projectAtFolder } from '../../../features/terminal/projectAtFolder';
import { holdFolderPath } from '../turn/folderLease/holdFolderPath';
import { persistFolderVersions } from './persistFolderVersions';

type Params = Readonly<{
  sessionId: SessionId;
  folderPath: string;
  runId: string;
  relativePaths?: ReadonlyArray<string>;
  isForced: boolean;
}>;

const inFlight = new Set<string>();

export const restoreFolderChange = ({ get }: SliceDeps) => {
  return async ({
    sessionId,
    folderPath,
    runId,
    relativePaths,
    isForced,
  }: Params): Promise<FolderRestoreResult> => {
    const key = [folderPath, runId, ...(relativePaths ?? ['*'])].join('\n');
    if (inFlight.has(key)) {
      throw new Error('This restore is already running');
    }
    inFlight.add(key);
    try {
      const restoreRunId = crypto.randomUUID();
      const folderName =
        projectAtFolder({ projects: get().projects, folder: folderPath })?.name ?? null;
      const held = await holdFolderPath({
        get,
        path: folderPath,
        folderName,
        holder: `undo:${restoreRunId}`,
        run: () =>
          fileVersionsFolderRestore({
            folderPath,
            sessionId,
            runId,
            restoreRunId,
            isForced,
            ...(relativePaths !== undefined && { relativePaths }),
          }),
      }).catch(async (error: unknown) => {
        await get().loadSessionFolderTurns({ sessionId, isForced: true });
        throw error;
      });
      if (held.kind === 'busy') {
        const writer = held.writer ?? 'Another session';
        throw new Error(
          `${writer} is writing in ${folderName ?? 'this folder'}. Undo once that turn ends.`,
        );
      }
      const result = held.value;
      if (result.status !== 'restored') {
        return result;
      }
      await get().loadSessionFolderTurns({ sessionId, isForced: true });
      await persistFolderVersions({
        sessionId,
        snapshotSource: 'restore',
        kept: result.kept,
        capturedAtMs: result.turn?.finishedAtMs ?? Date.now(),
      });
      return result;
    } finally {
      inFlight.delete(key);
    }
  };
};
