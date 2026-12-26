import type { ReminderEntry } from '@goodboy/types';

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

const NO_NOTES: NoteCounts = { late: 0, today: 0 };

export const homeNotes: HomeNotes = {
  countsOf: () => NO_NOTES,
  open: () => undefined,
};
