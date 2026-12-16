import type { ReminderEntry, ReminderId } from '@goodboy/types';
import type { AppStore } from '../../../store/store';

type Params = {
  readonly state: AppStore;
  readonly entryId: ReminderId;
};

export const captureLineOf = ({ state, entryId }: Params): ReminderEntry | null =>
  state.captureEntries.find((entry) => entry.id === entryId) ?? null;
