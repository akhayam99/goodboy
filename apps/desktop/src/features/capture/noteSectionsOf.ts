import type { ReminderEntry } from '@goodboy/types';
import { captureAtOf } from './captureAtOf';
import { dueNotesOf } from './dueNotesOf';

export type NoteSections = Readonly<{
  late: ReadonlyArray<ReminderEntry>;
  today: ReadonlyArray<ReminderEntry>;
  later: ReadonlyArray<ReminderEntry>;
  notes: ReadonlyArray<ReminderEntry>;
  done: ReadonlyArray<ReminderEntry>;
}>;

type Params = {
  readonly entries: ReadonlyArray<ReminderEntry>;
  readonly now: number;
};

type EntryParams = {
  readonly entry: ReminderEntry;
};

const isWaitingLine = ({ entry }: EntryParams): boolean =>
  entry.trigger !== 'none' && entry.trigger !== 'time';

const laterRankOf = ({ entry }: EntryParams): number =>
  captureAtOf({ entry }) ?? Number.POSITIVE_INFINITY;

export const noteSectionsOf = ({ entries, now }: Params): NoteSections => {
  const open = entries.filter((entry) => entry.doneAt === null);
  const { late, today } = dueNotesOf({ entries: open, now });
  const dueIds = new Set([...late, ...today].map((entry) => entry.id));
  const rest = open.filter((entry) => !dueIds.has(entry.id));
  const isLater = ({ entry }: EntryParams): boolean =>
    captureAtOf({ entry }) !== null || isWaitingLine({ entry });
  return {
    late,
    today,
    later: rest
      .filter((entry) => isLater({ entry }))
      .sort((one, two) => {
        const gap = laterRankOf({ entry: one }) - laterRankOf({ entry: two });
        return Number.isNaN(gap) || gap === 0 ? one.createdAt - two.createdAt : gap;
      }),
    notes: rest
      .filter((entry) => !isLater({ entry }))
      .sort((one, two) => two.createdAt - one.createdAt),
    done: entries
      .filter((entry) => entry.doneAt !== null)
      .sort((one, two) => (two.doneAt ?? 0) - (one.doneAt ?? 0)),
  };
};
