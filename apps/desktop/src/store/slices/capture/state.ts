import type { ReminderEntry } from '@goodboy/types';

export type CaptureState = {
  readonly captureEntries: ReadonlyArray<ReminderEntry>;
};

export const captureInitialState: CaptureState = {
  captureEntries: [],
};
