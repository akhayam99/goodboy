import { exploreFilesOf } from '../../map/exploreFilesOf';
import type { AppStore } from '../../../../store/store';
import type { IndexEntry } from '../indexEntry';

type Params = {
  readonly state: AppStore;
};

export const fileEntries = ({ state }: Params): ReadonlyArray<IndexEntry> =>
  exploreFilesOf({ state }).map((found): IndexEntry => ({
    value: found.path,
    label: found.entry.name,
    secondary: found.entry.isDir ? ['folder'] : [found.entry.relPath],
    detail: found.path,
    sessionId: found.sessionId,
    projectId: null,
    activityAt: 0,
    isCurrent: !found.entry.isDir,
  }));
