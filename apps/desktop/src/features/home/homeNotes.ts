import type { ReminderEntry } from '@goodboy/types';
import { useAppStore } from '../../store';
import { dueNotesOf } from '../capture/dueNotesOf';

export type NoteCounts = Readonly<{
  late: number;
  today: number;
}>;

type CountParams = {
  readonly entries: ReadonlyArray<ReminderEntry>;
  readonly now: number;
};

type HomeNotes = Readonly<{
  countsOf: (params: CountParams) => NoteCounts;
  open: () => void;
}>;

export const homeNotes: HomeNotes = {
  countsOf: ({ entries, now }) => {
    const { late, today } = dueNotesOf({ entries, now });
    return { late: late.length, today: today.length };
  },
  open: () => useAppStore.getState().openNotes({ entryId: null }),
};
