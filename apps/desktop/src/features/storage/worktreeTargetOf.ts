import { revealInFileManager } from '../../shared/lib/reveal';
import { openGuideChapter } from '../../shared/navigation/openGuideChapter';
import {
  storageFolderBucket,
  storageFolderStatus,
} from '../../store/slices/storage/classifyStorageFolder';
import type { AppStore } from '../../store/store';
import type { WorktreeActionTarget } from '../actions/types';
import { openFolder } from '../open/openFolder';
import { terminalsInFolder } from '../terminal/terminalsInFolder';
import { folderRemoveCopyOf } from './components/StoragePage/folderRemoveCopyOf';
import { worktreeRemoveIntentOf } from './worktreeRemoveIntentOf';

type Params = {
  readonly state: AppStore;
  readonly path: string;
  readonly now: number;
};

export const worktreeTargetOf = ({ state, path, now }: Params): WorktreeActionTarget | null => {
  const folder = state.storageFolders.find((candidate) => candidate.path === path);
  if (folder === undefined) {
    return null;
  }
  const liveTerminals = terminalsInFolder({
    tabs: { all: Object.values(state.terminalTabs).flat() },
    path: folder.path,
    mountId: folder.mountId,
  }).length;
  const status = storageFolderStatus({ folder, liveTerminals });
  return {
    kind: 'worktree',
    facts: {
      path: folder.path,
      isInUse: folder.origin === 'in-use',
      isKept: storageFolderBucket({ folder, now }) === 'kept',
      removeIntent: worktreeRemoveIntentOf({ folder, status }),
      onReveal: () => revealInFileManager({ path: folder.path }),
      onEditor: () => openFolder({ path: folder.path }),
      onKeep: ({ days }) => state.keepStorageFolder({ path: folder.path, days }),
      onStopKeeping: () =>
        state.keepStorageFolder({ path: folder.path, days: null, isStopping: true }),
      onRemove: ({ intent }) =>
        state
          .removeStorageFolders({
            paths: [folder.path],
            mode: folderRemoveCopyOf({ folder, intent }).mode,
          })
          .then((summary) => {
            const refused = summary.kept[0];
            if (refused === undefined || refused.kind === 'removed') {
              return;
            }
            throw new Error(refused.message ?? 'The folder was kept.');
          }),
      onLearn: () => openGuideChapter({ id: 'words' }),
    },
  };
};
