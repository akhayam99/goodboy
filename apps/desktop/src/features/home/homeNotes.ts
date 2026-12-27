import type { ReminderEntry } from '@goodboy/types';
import { useAppStore } from '../../store';
import { dueEverywhereOf } from '../capture/dueEverywhereOf';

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
    const { late, today } = dueEverywhereOf({ entries, workspaceId: null, now });
    return { late: late.length, today: today.length };
  },
  open: () => useAppStore.getState().openNotes({ entryId: null }),
};
