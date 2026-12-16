import type { SessionId } from '@goodboy/types';
import type { ExploreEntry } from '../../explore/explore';
import { joinExplorePath } from '../../explore/joinExplorePath';
import { selectWritableMounts } from '../../../store/slices/project-mounts/selectors';
import type { AppStore } from '../../../store/store';

export type ExploreFileFound = {
  readonly sessionId: SessionId;
  readonly sessionDir: string;
  readonly entry: ExploreEntry;
  readonly path: string;
};

type Params = {
  readonly state: AppStore;
};

type NameParams = {
  readonly path: string;
};

const lastSegmentOf = ({ path }: NameParams): string =>
  path
    .split(/[\\/]/)
    .filter((part) => part !== '')
    .at(-1) ?? path;

export const exploreFilesOf = ({ state }: Params): ReadonlyArray<ExploreFileFound> => {
  const open = state.drawer;
  const drawerFile: ReadonlyArray<ExploreFileFound> =
    open?.kind === 'explore-file'
      ? [
          {
            sessionId: open.sessionId,
            sessionDir: open.payload.sessionDir,
            entry: open.payload.entry,
            path: joinExplorePath({
              root: open.payload.sessionDir,
              relPath: open.payload.entry.relPath,
            }),
          },
        ]
      : [];
  const folders = state.sessions
    .filter((session) => session.deletedAt == null)
    .flatMap((session) =>
      selectWritableMounts({ state, sessionId: session.id }).map((mount): ExploreFileFound => ({
        sessionId: session.id,
        sessionDir: mount.worktreePath,
        entry: {
          name: lastSegmentOf({ path: mount.worktreePath }),
          relPath: '',
          isDir: true,
          sizeBytes: null,
          modifiedAt: null,
        },
        path: mount.worktreePath,
      })),
    );
  return [...drawerFile, ...folders];
};
