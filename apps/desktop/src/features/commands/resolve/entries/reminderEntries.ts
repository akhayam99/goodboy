import type { AppStore } from '../../../../store/store';
import type { IndexEntry } from '../indexEntry';

type Params = {
  readonly state: AppStore;
};

export const reminderEntries = ({ state }: Params): ReadonlyArray<IndexEntry> =>
  state.captureEntries
    .filter((entry) => entry.doneAt === null)
    .map((entry): IndexEntry => ({
      value: entry.id,
      label: entry.text,
      secondary: entry.body.length > 0 ? [entry.body] : [],
      detail: null,
      sessionId: null,
      projectId: null,
      activityAt: entry.dueAt ?? entry.createdAt,
    }));
