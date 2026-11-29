import type { ReminderEntry } from '@goodboy/types';

type Params = {
  readonly entries: ReadonlyArray<ReminderEntry>;
};

type CompareParams = {
  readonly left: ReminderEntry;
  readonly right: ReminderEntry;
};

const compareEntries = ({ left, right }: CompareParams): number => {
  if (left.dueAt !== right.dueAt) {
    if (left.dueAt === null) {
      return 1;
    }
    if (right.dueAt === null) {
      return -1;
    }
    return left.dueAt - right.dueAt;
  }
  if (left.createdAt !== right.createdAt) {
    return left.createdAt - right.createdAt;
  }
  return left.id < right.id ? -1 : left.id > right.id ? 1 : 0;
};

export const sortCaptureEntries = ({ entries }: Params): ReadonlyArray<ReminderEntry> =>
  [...entries].sort((left, right) => compareEntries({ left, right }));
