import type { ReminderEntry } from '@goodboy/types';
import { captureWhenOf } from './captureWhenOf';

type Params = {
  readonly entry: ReminderEntry;
  readonly now: number;
};

export type CaptureSavedMessage = Readonly<{
  title: string;
  message: string;
}>;

export const captureSavedMessageOf = ({ entry, now }: Params): CaptureSavedMessage => ({
  title:
    entry.dueAt === null
      ? 'Saved in Notes'
      : `Reminds you ${captureWhenOf({ at: entry.dueAt, now, isInSentence: true })}`,
  message: entry.text,
});
