import type { SessionId } from '@goodboy/types';
import { inPlaceFoldersOf } from '../../../slices/project-mounts/inPlaceFoldersOf';
import type { AppState } from '../../../types';

type Params = Readonly<{
  state: Pick<AppState, 'sessions' | 'projects' | 'sessionProjectMounts' | 'sessionMounts'>;
  sessionId: SessionId;
}>;

export const askRootsOf = ({ state, sessionId }: Params): ReadonlyArray<string> => [
  ...(state.sessionMounts[sessionId] ?? []).flatMap(({ worktreePath }) => worktreePath ?? []),
  ...inPlaceFoldersOf({ state, sessionId }).map(({ rootPath }) => rootPath),
];
