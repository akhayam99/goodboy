import { describe, expect, it } from 'vitest';
import { parseCapture } from './parseCapture';

const NOW = new Date(2026, 11, 26, 16, 40).getTime();

type AtParams = {
  readonly year?: number;
  readonly month?: number;
  readonly day: number;
  readonly hour?: number;
  readonly minute?: number;
};

const at = ({ year = 2026, month = 12, day, hour = 9, minute = 0 }: AtParams): number =>
  new Date(year, month - 1, day, hour, minute).getTime();

const parse = (text: string) => {
  const result = parseCapture({ text, now: NOW });
  return { ...result, lit: result.spans.map(({ start, end }) => text.slice(start, end)) };
};

describe('what comes back', () => {
  const monday = { kind: 'week', weekday: 1 };
  const friday = { kind: 'week', weekday: 5 };
  it.each([
    ['every Monday at 9 check the backups', monday, at({ day: 28 }), 'check the backups'],
    ['ogni lunedì alle 9 controllare i backup', monday, at({ day: 28 }), 'controllare i backup'],
    ['tutti i lunedì standup', monday, at({ day: 28 }), 'standup'],
    ['send the hours every friday', friday, at({ year: 2027, month: 1, day: 1 }), 'send the hours'],
    [
      'every friday evening backup',
      friday,
      at({ year: 2027, month: 1, day: 1, hour: 20 }),
      'backup',
    ],
    [
      'remind me every Friday to send the hours',
      friday,
      at({ year: 2027, month: 1, day: 1 }),
      'send the hours',
    ],
    ['every day at 18:00 stretch', { kind: 'day' }, at({ day: 26, hour: 18 }), 'stretch'],
    ['tutti i giorni alle 8 acqua', { kind: 'day' }, at({ day: 27, hour: 8 }), 'acqua'],
    ['ogni mattina leggere la posta', { kind: 'day' }, at({ day: 27 }), 'leggere la posta'],
    ['ogni sera alle 9 riepilogo', { kind: 'day' }, at({ day: 26, hour: 21 }), 'riepilogo'],
    ['check the backups daily', { kind: 'day' }, at({ day: 27 }), 'check the backups'],
    ['every weekday at 9:30 standup', { kind: 'weekday' }, at({ day: 28, minute: 30 }), 'standup'],
    ['ogni giorno feriale standup', { kind: 'weekday' }, at({ day: 28 }), 'standup'],
    [
      'every two weeks retro',
      { kind: 'weeks', every: 2 },
      at({ year: 2027, month: 1, day: 9 }),
      'retro',
    ],
    ['every other week on Tuesday retro', { kind: 'weeks', every: 2 }, at({ day: 29 }), 'retro'],
    [
      'ogni primo del mese fattura a Northwind',
      { kind: 'month', date: 1 },
      at({ year: 2027, month: 1, day: 1 }),
      'fattura a Northwind',
    ],
    [
      'il 15 di ogni mese affitto',
      { kind: 'month', date: 15 },
      at({ year: 2027, month: 1, day: 15 }),
      'affitto',
    ],
    [
      'every month on the 31st close the books',
      { kind: 'month', date: 31 },
      at({ day: 31 }),
      'close the books',
    ],
    ['last day of every month invoices', { kind: 'month', date: 31 }, at({ day: 31 }), 'invoices'],
    [
      'every year on 4 February renew the domain',
      { kind: 'year', month: 2, date: 4 },
      at({ year: 2027, month: 2, day: 4 }),
      'renew the domain',
    ],
    [
      'ogni 4 febbraio rinnovo',
      { kind: 'year', month: 2, date: 4 },
      at({ year: 2027, month: 2, day: 4 }),
      'rinnovo',
    ],
    [
      'every 29 February party',
      { kind: 'year', month: 2, date: 29 },
      at({ year: 2027, month: 2, day: 28 }),
      'party',
    ],
  ])('reads "%s"', (text, repeat, dueAt, left) => {
    expect(parse(text)).toMatchObject({ repeat, dueAt, text: left, kind: 'reminder' });
  });

  it('lights the words of the repeat and of the hour', () => {
    expect(parse('every Monday at 9 check').lit).toEqual(['every Monday', 'at 9']);
  });

  it('takes the afternoon for "every day at 5" and offers the morning', () => {
    const result = parse('every monday at 5 call');

    expect(result.dueAt).toBe(at({ day: 28, hour: 17 }));
    expect(result.clockAmbiguity).toEqual({
      morningAt: at({ day: 28, hour: 5 }),
      eveningAt: at({ day: 28, hour: 17 }),
    });
  });

  it('is one time for a day with no word of repeating', () => {
    expect(parse('il venerdì consegna')).toMatchObject({
      repeat: null,
      dueAt: at({ year: 2027, month: 1, day: 1 }),
    });
  });
});

describe('what it does not take for a repeat', () => {
  it.each([
    'daily standup notes',
    'weekly report to Mara',
    'every monday and thursday run',
    'every 3 days water the plants',
    'every 2 hours stretch',
    'ogni 3 mesi pagare alle 9',
    'every quarter at 9 close',
    'every day we ship',
    'not every monday',
    'every time it fails',
    'every pull request needs a review',
  ])('leaves "%s" as it is', (text) => {
    expect(parse(text)).toMatchObject({ repeat: null, dueAt: null, text, lit: [] });
  });
});
