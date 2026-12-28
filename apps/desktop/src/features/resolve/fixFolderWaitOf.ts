import type { SessionId } from '@goodboy/types';
import { folderWaitLineOf } from '../../store/slices/folder-writes/folderWaitLineOf';
import type { AppState } from '../../store/types';
import { folderWriterAtOf } from '../branch/folderWriterAtOf';
import type { WriterState } from '../branch/folderWriterOf';

type Params = {
  readonly state: WriterState &
    Pick<AppState, 'sessionResolveCandidates' | 'sessionResolveQueueItems'>;
  readonly sessionId: SessionId;
  readonly threadIds: ReadonlyArray<string>;
};

export const fixFolderWaitOf = ({ state, sessionId, threadIds }: Params): string | null => {
  const inFolder = (state.sessionResolveCandidates[sessionId] ?? []).filter(
    ({ candidate, undo }) => candidate.state === 'ready' || undo !== undefined,
  );
  if (inFolder.length === 0 || threadIds.length === 0) {
    return null;
  }
  const itemIds = new Set(
    (state.sessionResolveQueueItems[sessionId] ?? [])
      .filter(({ thread }) => threadIds.includes(thread.threadId))
      .map(({ item }) => item.id),
  );
  for (const { candidate, items } of inFolder) {
    if (!items.some((item) => itemIds.has(item.queueItemId))) {
      continue;
    }
    const { worktreePath } = candidate;
    const writer = folderWriterAtOf({ state, sessionId, mountId: null, worktreePath });
    if (writer !== null) {
      return folderWaitLineOf({ writer });
    }
  }
  return null;
};
