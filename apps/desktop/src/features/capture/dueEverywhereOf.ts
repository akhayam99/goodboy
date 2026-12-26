import type { ReminderEntry, WorkspaceId } from '@goodboy/types';
import { dueNotesOf, type DueNotes } from './dueNotesOf';

type Params = {
  readonly entries: ReadonlyArray<ReminderEntry>;
  readonly workspaceId: WorkspaceId | null;
  readonly now: number;
};

export type DueEverywhere = DueNotes &
  Readonly<{
    elsewhere: DueNotes;
  }>;

export const dueEverywhereOf = ({ entries, workspaceId, now }: Params): DueEverywhere => {
  const all = dueNotesOf({ entries, now });
  return {
    ...all,
    elsewhere: {
      late: all.late.filter((entry) => entry.workspaceId !== workspaceId),
      today: all.today.filter((entry) => entry.workspaceId !== workspaceId),
    },
  };
};
