import { describe, expect, it } from 'vitest';
import type { ReminderEntry, ReminderKind } from '@goodboy/types';
import { dueCapturesOf } from './dueCapturesOf';
import { dueNotesOf } from './dueNotesOf';
import { noteSectionsOf } from './noteSectionsOf';
import { noteWhenOf } from './noteWhenOf';
import { noteEntryOf } from './testing/noteEntryOf';

const NOW = new Date(2026, 11, 26, 16, 40).getTime();
const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;
const KINDS: ReadonlyArray<ReminderKind> = ['reminder', 'todo', 'note'];

type EntriesParams = {
  readonly entries: ReadonlyArray<ReminderEntry>;
};

type SectionParams = {
  readonly entry: ReminderEntry;
};

const idsOf = ({ entries }: EntriesParams): ReadonlyArray<string> => entries.map(({ id }) => id);

const sectionOf = ({ entry }: SectionParams): string | undefined =>
  Object.entries(noteSectionsOf({ entries: [entry], now: NOW })).find(
    ([, entries]) => entries.length === 1,
  )?.[0];

describe('where a line stands, old kinds included', () => {
  const states = [
    ['no date', {}, 'notes'],
    ['a date that passed', { trigger: 'time', dueAt: NOW - DAY }, 'late'],
    ['a date a minute ago', { trigger: 'time', dueAt: NOW - MINUTE }, 'late'],
    ['a date later today', { trigger: 'time', dueAt: NOW + HOUR }, 'today'],
    ['a date after today', { trigger: 'time', dueAt: NOW + DAY }, 'later'],
    [
      'late, moved to tomorrow',
      { trigger: 'time', dueAt: NOW - DAY, snoozedUntil: NOW + DAY },
      'later',
    ],
    ['late, moved and late again', { trigger: 'time', dueAt: 1, snoozedUntil: NOW - HOUR }, 'late'],
    ['no date, moved to tonight', { snoozedUntil: NOW + HOUR }, 'today'],
    ['a move that was taken back', { snoozedUntil: 0 }, 'notes'],
    ['a date with a move that was taken back', { dueAt: NOW + DAY, snoozedUntil: 0 }, 'later'],
    ['waits for checks', { trigger: 'ci_green' }, 'later'],
    ['waits for an agent', { trigger: 'agent_done' }, 'later'],
    ['waits for the end of a call', { trigger: 'call_end' }, 'later'],
    ['checks that went green', { trigger: 'ci_green', dueAt: NOW - HOUR }, 'late'],
    ['done with a date', { trigger: 'time', dueAt: NOW - DAY, doneAt: NOW - HOUR }, 'done'],
    ['done with no date', { doneAt: NOW - HOUR }, 'done'],
  ] as const;

  for (const kind of KINDS) {
    it.each(states)(`a ${kind} with %s`, (_, patch, section) => {
      expect(sectionOf({ entry: noteEntryOf({ id: 'line', kind, ...patch }) })).toBe(section);
    });
  }
});

describe('the order inside a section', () => {
  it('puts the newest late one, the next today, the soonest later and the newest note first', () => {
    const entries = [
      noteEntryOf({ id: 'late-old', dueAt: NOW - 5 * DAY }),
      noteEntryOf({ id: 'late-new', dueAt: NOW - DAY }),
      noteEntryOf({ id: 'today-18', dueAt: NOW + 2 * HOUR }),
      noteEntryOf({ id: 'today-17', dueAt: NOW + HOUR }),
      noteEntryOf({ id: 'waits', trigger: 'ci_green', createdAt: 5 }),
      noteEntryOf({ id: 'later-far', dueAt: NOW + 9 * DAY }),
      noteEntryOf({ id: 'later-soon', dueAt: NOW + DAY }),
      noteEntryOf({ id: 'note-old', createdAt: 10 }),
      noteEntryOf({ id: 'note-new', createdAt: 20 }),
      noteEntryOf({ id: 'done-old', doneAt: 10 }),
      noteEntryOf({ id: 'done-new', doneAt: 20 }),
    ];
    const sections = noteSectionsOf({ entries, now: NOW });

    expect(idsOf({ entries: sections.late })).toEqual(['late-new', 'late-old']);
    expect(idsOf({ entries: sections.today })).toEqual(['today-17', 'today-18']);
    expect(idsOf({ entries: sections.later })).toEqual(['later-soon', 'later-far', 'waits']);
    expect(idsOf({ entries: sections.notes })).toEqual(['note-new', 'note-old']);
    expect(idsOf({ entries: sections.done })).toEqual(['done-new', 'done-old']);
  });
});

describe('a note that repeats', () => {
  const WEEK = 7 * DAY;
  const weekly = noteEntryOf({
    id: 'weekly',
    trigger: 'time',
    dueAt: new Date(2026, 11, 7, 9).getTime(),
    repeatRule: 'week:1@540',
  });

  it('is one late line that says how many it missed, not a pile', () => {
    expect(sectionOf({ entry: weekly })).toBe('late');
    expect(noteWhenOf({ entry: weekly, now: NOW })).toBe('Mon Dec 21, missed 3');
    expect(noteWhenOf({ entry: weekly, now: NOW - WEEK })).toBe('Mon Dec 14, missed 2');
  });

  it('is late or later once, never both, when it also comes back today', () => {
    const daily = { ...weekly, id: weekly.id, repeatRule: 'day@1080' };
    const { late, today } = dueNotesOf({ entries: [daily], now: NOW });

    expect([late.length, today.length]).toEqual([1, 0]);
  });

  it('waits under Later with its next date', () => {
    const entry = { ...weekly, dueAt: new Date(2026, 11, 28, 9).getTime() };

    expect(sectionOf({ entry })).toBe('later');
    expect(noteWhenOf({ entry, now: NOW })).toBe('Monday 09:00');
  });
});

describe('dueNotesOf', () => {
  it('counts late with the one count of due reminders, and today up to midnight', () => {
    const entries = [
      noteEntryOf({ id: 'late', dueAt: NOW - DAY }),
      noteEntryOf({ id: 'now', dueAt: NOW }),
      noteEntryOf({ id: 'last', dueAt: new Date(2026, 11, 26, 23, 59).getTime() }),
      noteEntryOf({ id: 'midnight', dueAt: new Date(2026, 11, 27).getTime() }),
      noteEntryOf({ id: 'note' }),
    ];
    const { late, today } = dueNotesOf({ entries, now: NOW });

    expect(idsOf({ entries: late })).toEqual(['now', 'late']);
    expect(late).toHaveLength(dueCapturesOf({ entries, now: NOW }).length);
    expect(idsOf({ entries: today })).toEqual(['last']);
  });
});
