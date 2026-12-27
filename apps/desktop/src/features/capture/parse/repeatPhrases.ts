import type { RepeatMention } from './captureParseTypes';

export type RepeatPhrase = {
  readonly words: string;
  readonly mention: RepeatMention;
  readonly isTrailing?: boolean;
};

const DAY: RepeatMention = { kind: 'day' };
const WEEKDAY: RepeatMention = { kind: 'weekday' };
const WEEK: RepeatMention = { kind: 'week' };
const WEEKS: RepeatMention = { kind: 'weeks' };
const MONTH: RepeatMention = { kind: 'month' };
const LAST_DAY: RepeatMention = { kind: 'month', date: 31 };
const YEAR: RepeatMention = { kind: 'year' };

export const REPEAT_PHRASES: ReadonlyArray<RepeatPhrase> = [
  { words: 'on the last day of EVERY month', mention: LAST_DAY },
  { words: 'the last day of EVERY month', mention: LAST_DAY },
  { words: 'last day of EVERY month', mention: LAST_DAY },
  { words: 'at the end of EVERY month', mention: LAST_DAY },
  { words: 'the end of EVERY month', mention: LAST_DAY },
  { words: 'end of EVERY month', mention: LAST_DAY },
  { words: 'ultimo giorno di EVERY mese', mention: LAST_DAY },
  { words: 'ultimo giorno del mese', mention: LAST_DAY, isTrailing: true },
  { words: 'EVERY fine mese', mention: LAST_DAY },
  { words: 'EVERY month on the DATE', mention: MONTH },
  { words: 'EVERY month on DATE', mention: MONTH },
  { words: 'EVERY mese il DATE', mention: MONTH },
  { words: 'EVERY DATE day of the month', mention: MONTH },
  { words: 'EVERY DATE of the month', mention: MONTH },
  { words: 'EVERY DATE giorno del mese', mention: MONTH },
  { words: 'EVERY DATE del mese', mention: MONTH },
  { words: 'on the DATE of EVERY month', mention: MONTH },
  { words: 'the DATE of EVERY month', mention: MONTH },
  { words: 'DATE day of EVERY month', mention: MONTH },
  { words: 'DATE of EVERY month', mention: MONTH },
  { words: 'il DATE giorno di EVERY mese', mention: MONTH },
  { words: 'il DATE di EVERY mese', mention: MONTH },
  { words: 'DATE di EVERY mese', mention: MONTH },
  { words: 'EVERY working day', mention: WEEKDAY },
  { words: 'EVERY workday', mention: WEEKDAY },
  { words: 'EVERY weekday', mention: WEEKDAY },
  { words: 'EVERY giorno feriale', mention: WEEKDAY },
  { words: 'EVERY giorno lavorativo', mention: WEEKDAY },
  { words: 'tutti i giorni feriali', mention: WEEKDAY },
  { words: 'tutti i giorni lavorativi', mention: WEEKDAY },
  { words: 'nei giorni feriali', mention: WEEKDAY },
  { words: 'on weekdays', mention: WEEKDAY },
  { words: 'EVERY COUNT weeks on WEEKDAY', mention: WEEKS },
  { words: 'EVERY COUNT settimane il WEEKDAY', mention: WEEKS },
  { words: 'EVERY COUNT settimane di WEEKDAY', mention: WEEKS },
  { words: 'EVERY other week on WEEKDAY', mention: { kind: 'weeks', every: 2 } },
  { words: 'EVERY COUNT weeks', mention: WEEKS },
  { words: 'EVERY COUNT settimane', mention: WEEKS },
  { words: 'EVERY other week', mention: { kind: 'weeks', every: 2 } },
  { words: 'EVERY week on WEEKDAY', mention: WEEK },
  { words: 'EVERY settimana il WEEKDAY', mention: WEEK },
  { words: 'EVERY settimana di WEEKDAY', mention: WEEK },
  { words: 'EVERY WEEKDAY PART', mention: WEEK },
  { words: 'EVERY WEEKDAY', mention: WEEK },
  { words: 'tutti i WEEKDAY', mention: WEEK },
  { words: 'tutte le WEEKDAY', mention: WEEK },
  { words: 'EVERY week', mention: WEEK },
  { words: 'EVERY settimana', mention: WEEK },
  { words: 'tutte le settimane', mention: WEEK },
  { words: 'EVERY PART', mention: DAY },
  { words: 'EVERY day', mention: DAY },
  { words: 'EVERY giorno', mention: DAY },
  { words: 'tutti i giorni', mention: DAY },
  { words: 'tutte le mattine', mention: { kind: 'day', part: 'morning' } },
  { words: 'tutte le sere', mention: { kind: 'day', part: 'evening' } },
  { words: 'EVERY month', mention: MONTH },
  { words: 'EVERY mese', mention: MONTH },
  { words: 'tutti i mesi', mention: MONTH },
  { words: 'EVERY year', mention: YEAR },
  { words: 'EVERY anno', mention: YEAR },
  { words: 'tutti gli anni', mention: YEAR },
  { words: 'daily', mention: DAY, isTrailing: true },
  { words: 'weekly', mention: WEEK, isTrailing: true },
  { words: 'monthly', mention: MONTH, isTrailing: true },
  { words: 'yearly', mention: YEAR, isTrailing: true },
];
