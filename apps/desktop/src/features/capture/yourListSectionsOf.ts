import type { ReminderEntry } from '@goodboy/types';
import { dayStartOf } from '../calendar/dayStartOf';

export type YourListSectionId = 'today' | 'later' | 'noDate' | 'notes' | 'done';

export type YourListSection = Readonly<{
  id: YourListSectionId;
  label: string;
  entries: ReadonlyArray<ReminderEntry>;
}>;

type Params = {
  readonly entries: ReadonlyArray<ReminderEntry>;
  readonly now: number;
};

type SectionParams = OpenParams & {
  readonly now: number;
};

type OpenParams = {
  readonly entry: ReminderEntry;
};

const LABELS: Readonly<Record<YourListSectionId, string>> = {
  today: 'Today',
  later: 'Later',
  noDate: 'No date',
  notes: 'Notes',
  done: 'Done',
};

const IDS: ReadonlyArray<YourListSectionId> = ['today', 'later', 'noDate', 'notes', 'done'];

const shownAtOf = ({ entry }: OpenParams): number | null => entry.snoozedUntil ?? entry.dueAt;

const sectionOf = ({ entry, now }: SectionParams): YourListSectionId => {
  if (entry.doneAt !== null) {
    return 'done';
  }
  if (entry.kind === 'note') {
    return 'notes';
  }
  const at = shownAtOf({ entry });
  if (at === null) {
    return 'noDate';
  }
  return at < dayStartOf({ at: now, dayOffset: 1 }) ? 'today' : 'later';
};

export const yourListSectionsOf = ({ entries, now }: Params): ReadonlyArray<YourListSection> => {
  const groups = new Map<YourListSectionId, Array<ReminderEntry>>(IDS.map((id) => [id, []]));
  for (const entry of entries) {
    groups.get(sectionOf({ entry, now }))?.push(entry);
  }
  return IDS.flatMap((id) => {
    const list = groups.get(id) ?? [];
    if (list.length === 0) {
      return [];
    }
    const sorted =
      id === 'done'
        ? [...list].sort((left, right) => (right.doneAt ?? 0) - (left.doneAt ?? 0))
        : list;
    return [{ id, label: LABELS[id], entries: sorted }];
  });
};
