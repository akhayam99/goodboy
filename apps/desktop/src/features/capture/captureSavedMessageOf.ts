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

const savedTitleOf = ({ entry, now }: Params): string => {
  switch (entry.kind) {
    case 'todo':
      return 'Saved as a todo';
    case 'note':
      return 'Saved as a note';
    case 'reminder':
      return entry.dueAt === null
        ? 'Saved as a reminder'
        : `Saved as a reminder for ${captureWhenOf({ at: entry.dueAt, now })}`;
    default: {
      const unreachable: never = entry.kind;
      return unreachable;
    }
  }
};

export const captureSavedMessageOf = ({ entry, now }: Params): CaptureSavedMessage => ({
  title: savedTitleOf({ entry, now }),
  message: entry.text,
});
