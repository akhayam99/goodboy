import { EVENING_HOUR, MORNING_HOUR } from './captureParseConstants';
import type { DayMatch, Relative, RelativeUnit } from './captureParseTypes';

export const DAY_WORDS: ReadonlyMap<string, DayMatch> = new Map<string, DayMatch>([
  ['oggi', { kind: 'offset', days: 0, part: null }],
  ['today', { kind: 'offset', days: 0, part: null }],
  ['domani', { kind: 'offset', days: 1, part: null }],
  ['tomorrow', { kind: 'offset', days: 1, part: null }],
  ['tmrw', { kind: 'offset', days: 1, part: null }],
  ['dopodomani', { kind: 'offset', days: 2, part: null }],
  ['stasera', { kind: 'offset', days: 0, part: 'evening' }],
  ['tonight', { kind: 'offset', days: 0, part: 'evening' }],
  ['domattina', { kind: 'offset', days: 1, part: 'morning' }],
  ['stamattina', { kind: 'offset', days: 0, part: 'morning' }],
]);

export const DAY_PHRASES: ReadonlyArray<{
  readonly words: ReadonlyArray<string>;
  readonly day: DayMatch;
}> = [{ words: ['day', 'after', 'tomorrow'], day: { kind: 'offset', days: 2, part: null } }];

export const DAY_PART_HOURS: ReadonlyMap<string, number> = new Map<string, number>([
  ['morning', MORNING_HOUR],
  ['evening', EVENING_HOUR],
]);

export const WEEKDAY_WORDS: ReadonlyMap<string, number> = new Map<string, number>([
  ['domenica', 0],
  ['lunedi', 1],
  ['martedi', 2],
  ['mercoledi', 3],
  ['giovedi', 4],
  ['venerdi', 5],
  ['sabato', 6],
  ['sunday', 0],
  ['monday', 1],
  ['tuesday', 2],
  ['wednesday', 3],
  ['thursday', 4],
  ['friday', 5],
  ['saturday', 6],
  ['mon', 1],
  ['tue', 2],
  ['tues', 2],
  ['wed', 3],
  ['thu', 4],
  ['thur', 4],
  ['thurs', 4],
  ['fri', 5],
]);

export const MONTH_WORDS: ReadonlyMap<string, number> = new Map<string, number>([
  ['gennaio', 0],
  ['febbraio', 1],
  ['marzo', 2],
  ['aprile', 3],
  ['maggio', 4],
  ['giugno', 5],
  ['luglio', 6],
  ['agosto', 7],
  ['settembre', 8],
  ['ottobre', 9],
  ['novembre', 10],
  ['dicembre', 11],
  ['january', 0],
  ['february', 1],
  ['march', 2],
  ['april', 3],
  ['may', 4],
  ['june', 5],
  ['july', 6],
  ['august', 7],
  ['september', 8],
  ['october', 9],
  ['november', 10],
  ['december', 11],
  ['jan', 0],
  ['feb', 1],
  ['apr', 3],
  ['jun', 5],
  ['jul', 6],
  ['aug', 7],
  ['sep', 8],
  ['sept', 8],
  ['oct', 9],
  ['nov', 10],
  ['dec', 11],
]);

export const FIRST_WORDS: ReadonlySet<string> = new Set(['first', 'primo']);

export const DATE_PREFIXES: ReadonlySet<string> = new Set([
  'il',
  'the',
  'on',
  'in',
  'by',
  'for',
  'entro',
  'per',
]);

export const WEEKDAY_PREFIXES: ReadonlySet<string> = new Set([
  'il',
  'lo',
  'on',
  'next',
  'prossimo',
  'prossima',
]);

export const NEXT_WORDS: ReadonlySet<string> = new Set(['next', 'prossimo', 'prossima']);

export const NEXT_SUFFIXES: ReadonlySet<string> = new Set(['prossimo', 'prossima']);

export const RELATIVE_LEADS: ReadonlySet<string> = new Set(['tra', 'fra', 'in']);

export const CLOCK_LEADS: ReadonlySet<string> = new Set(['alle', 'at', 'by', 'ore']);

export const NUMBER_WORDS: ReadonlyMap<string, number> = new Map<string, number>([
  ['a', 1],
  ['an', 1],
  ['un', 1],
  ['uno', 1],
  ['una', 1],
  ['one', 1],
  ['two', 2],
  ['due', 2],
  ['three', 3],
  ['tre', 3],
  ['four', 4],
  ['quattro', 4],
  ['five', 5],
  ['cinque', 5],
  ['six', 6],
  ['sei', 6],
  ['seven', 7],
  ['sette', 7],
  ['eight', 8],
  ['otto', 8],
  ['nine', 9],
  ['nove', 9],
  ['ten', 10],
  ['dieci', 10],
  ['eleven', 11],
  ['undici', 11],
  ['twelve', 12],
  ['dodici', 12],
  ['thirteen', 13],
  ['tredici', 13],
  ['fourteen', 14],
  ['quattordici', 14],
  ['fifteen', 15],
  ['quindici', 15],
  ['sixteen', 16],
  ['sedici', 16],
  ['seventeen', 17],
  ['diciassette', 17],
  ['eighteen', 18],
  ['diciotto', 18],
  ['nineteen', 19],
  ['diciannove', 19],
  ['twenty', 20],
  ['venti', 20],
  ['thirty', 30],
  ['trenta', 30],
]);

export type UnitWord = RelativeUnit | 'weeks';

export const UNIT_WORDS: ReadonlyMap<string, UnitWord> = new Map<string, UnitWord>([
  ['m', 'minutes'],
  ['min', 'minutes'],
  ['mins', 'minutes'],
  ['minute', 'minutes'],
  ['minutes', 'minutes'],
  ['minuto', 'minutes'],
  ['minuti', 'minutes'],
  ['h', 'hours'],
  ['hr', 'hours'],
  ['hrs', 'hours'],
  ['hour', 'hours'],
  ['hours', 'hours'],
  ['ora', 'hours'],
  ['ore', 'hours'],
  ['day', 'days'],
  ['days', 'days'],
  ['giorno', 'days'],
  ['giorni', 'days'],
  ['week', 'weeks'],
  ['weeks', 'weeks'],
  ['settimana', 'weeks'],
  ['settimane', 'weeks'],
]);

export const SPOKEN_RELATIVES: ReadonlyMap<string, Relative> = new Map<string, Relative>([
  ["un'ora", { amount: 1, unit: 'hours' }],
  ["mezz'ora", { amount: 30, unit: 'minutes' }],
  ['mezzora', { amount: 30, unit: 'minutes' }],
]);

export const SPOKEN_HOURS: ReadonlyMap<string, number> = new Map<string, number>([["all'una", 1]]);

export const NOON_WORDS: ReadonlySet<string> = new Set(['mezzogiorno', 'noon']);

export const END_OF_DAY_WORDS: ReadonlySet<string> = new Set(['eod']);

export const END_OF_DAY_PHRASES: ReadonlyArray<ReadonlyArray<string>> = [
  ['fine', 'giornata'],
  ['end', 'of', 'day'],
];

export const REMIND_PHRASES: ReadonlyArray<ReadonlyArray<string>> = [
  ['remind', 'me', 'to'],
  ['remind', 'me'],
  ['ricordami', 'di'],
  ['ricordami'],
];

export const REMIND_FILLERS: ReadonlySet<string> = new Set(['to', 'di']);

export const NOTE_PREFIXES: ReadonlyArray<string> = ['note:', 'nota:'];

export const HALF_WORDS: ReadonlySet<string> = new Set(['mezza', 'mezzo']);
