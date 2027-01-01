import type { SessionId } from '@goodboy/types';
import {
  fileVersionsFolderListTurns,
  type FolderTurnManifest,
} from '../../../features/file-versions/fileVersions';
import { restoredChanges } from '../../../features/file-versions/restoredChanges';
import { turnChanges } from '../../../features/file-versions/turnChanges';
import { createLatestOnly } from '../../runtime/state-writes/latestOnly';
import { historyCandidatesOf } from '../project-mounts/inPlaceFoldersOf';
import type { SliceDeps } from '../../slice-types';
import { readingFolderTurns } from './readingFolderTurns';

type Params = Readonly<{
  sessionId: SessionId;
  isForced?: boolean;
}>;

const latest = createLatestOnly();

export const loadSessionFolderTurns = ({ set, get }: SliceDeps) => {
  return ({ sessionId, isForced = false }: Params): Promise<void> => {
    if (!isForced && get().sessionFolderTurns[sessionId] !== undefined) {
      return Promise.resolve();
    }
    const running = readingFolderTurns.get(sessionId);
    if (!isForced && running !== undefined) {
      return running;
    }
    const folders = historyCandidatesOf({ state: get(), sessionId });
    const read = latest
      .run({
        key: sessionId,
        request: async () => {
          const lists = await Promise.all(
            folders.map((folder) =>
              fileVersionsFolderListTurns({ folderPath: folder.rootPath, sessionId }),
            ),
          );
          return lists
            .flat()
            .sort((left: FolderTurnManifest, right: FolderTurnManifest) =>
              right.finishedAtMs !== left.finishedAtMs
                ? right.finishedAtMs - left.finishedAtMs
                : right.runId.localeCompare(left.runId),
            );
        },
        apply: (turns) => {
          set((state) => ({
            sessionFolderTurns: { ...state.sessionFolderTurns, [sessionId]: turns },
            sessionFolderSummary: {
              ...state.sessionFolderSummary,
              [sessionId]: { counts: turnChanges({ turns }), restored: restoredChanges({ turns }) },
            },
          }));
        },
      })
      .then(() => undefined)
      .finally(() => {
        if (readingFolderTurns.get(sessionId) === read) {
          readingFolderTurns.delete(sessionId);
        }
      });
    readingFolderTurns.set(sessionId, read);
    return read;
  };
};
