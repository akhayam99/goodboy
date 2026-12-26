import { describe, expect, it } from 'vitest';
import { parseCapture } from './parseCapture';

const NOW = new Date(2026, 11, 2, 11, 20, 40, 500).getTime();

type AtParams = {
  readonly day: number;
  readonly hour: number;
  readonly minute?: number;
};

type ParseParams = {
  readonly text: string;
  readonly now?: number;
};

const at = ({ day, hour, minute = 0 }: AtParams): number =>
  new Date(2026, 11, day, hour, minute).getTime();

const parse = ({ text, now = NOW }: ParseParams) => {
  const result = parseCapture({ text, now });
  return { ...result, lit: result.spans.map(({ start, end }) => text.slice(start, end)) };
};

describe('words that only look like a date', () => {
  it.each([
    'version 2.5 is out',
    'python 3.12 upgrade',
    'May flowers',
    'the first case',
    '4 may be enough',
    'look at 5 PRs',
    'increase the timeout by 5',
    'costs 2.50 euro',
    'at one point we failed',
    'fix the 9:30 standup',
    'prepare the friday demo',
    'Black Friday page',
    'last friday Robin asked',
    'notes from today',
    'today we shipped it',
    'the job finishes in 10 minutes',
    'send the end of day report',
    'on March 3 customers left',
    '4 December 2025 report',
    'monday and tuesday off',
    'monday to friday',
    'call at 9 or 10',
    'tomorrow at 9 and friday at 10',
    'friday is off',
    'costs 4.30 a month',
    'before tomorrow the build is red',
    'from 9 at 18 focus',
    'rispondere alle 5 richieste di Mara',
    'preparare la demo di venerdì',
    'il report del 4 febbraio',
    'dal 4 febbraio in poi',
    'venerdì scorso Robin ha chiesto',
    'oggi ho visto Robin',
    'stamattina ho visto un errore',
    'la riunione di domani',
    'il certificato scade tra 10 giorni',
    'dalle 9 alle 18 focus',
    'lunedì e martedì ferie',
    'maggio è lungo',
    'venerdì è festa',
    'alle 9 alle 10 riunione',
    'il primo caso',
    'versione 2.5',
    '+39 02 1234 5678',
    'http://localhost:5173/at/5',
    'ledger-core@2.1.0 at commit 5f3a',
  ])('leaves "%s" as it is', (text) => {
    expect(parse({ text })).toMatchObject({ kind: 'todo', dueAt: null, text, lit: [] });
  });
});

describe('the part of the day', () => {
  it.each([
    ['tomorrow morning call Robin', at({ day: 3, hour: 9 })],
    ['tomorrow afternoon call Robin', at({ day: 3, hour: 15 })],
    ['tomorrow evening at 8 call Robin', at({ day: 3, hour: 20 })],
    ['this afternoon call Robin', at({ day: 2, hour: 15 })],
    ['call Robin friday evening', at({ day: 4, hour: 20 })],
    ['domani sera cena', at({ day: 3, hour: 20 })],
    ['domani pomeriggio alle 4 dentista', at({ day: 3, hour: 16 })],
    ['sabato mattina corsa', at({ day: 5, hour: 9 })],
    ['alle 5 di mattina volo', at({ day: 3, hour: 5 })],
    ['alle 5 del pomeriggio dentista', at({ day: 2, hour: 17 })],
    ['alle 9 di sera cena', at({ day: 2, hour: 21 })],
  ])('reads "%s"', (text, dueAt) => {
    expect(parse({ text }).dueAt).toBe(dueAt);
    expect(parse({ text }).clockAmbiguity).toBeNull();
  });
});

describe('12 and 24 hours', () => {
  it.each([
    ['at 5pm call', 17, 0],
    ['4.30 pm call', 16, 30],
    ['at 12pm call', 12, 0],
    ['at 12am call', 24, 0],
    ['alle 17 chiamare', 17, 0],
    ['alle 17.30 chiamare', 17, 30],
    ['alle 9 e un quarto chiamare', 33, 15],
    ['alle 14 e venti chiamare', 14, 20],
    ['ore 0:30 deploy', 24, 30],
  ])('reads "%s"', (text, hour, minute) => {
    expect(parse({ text }).dueAt).toBe(at({ day: 2, hour, minute }));
  });

  it('takes 1 to 7 on another day for the afternoon and still offers the morning', () => {
    const result = parse({ text: 'lunch with Iris tomorrow at 1' });
    expect(result.dueAt).toBe(at({ day: 3, hour: 13 }));
    expect(result.clockAmbiguity).toEqual({
      morningAt: at({ day: 3, hour: 1 }),
      eveningAt: at({ day: 3, hour: 13 }),
    });
    expect(parse({ text: 'domani alle 9 standup' })).toMatchObject({
      dueAt: at({ day: 3, hour: 9 }),
      clockAmbiguity: null,
    });
  });
});

describe('around midnight and over a clock change', () => {
  it('counts tomorrow from the day on the wall', () => {
    const before = at({ day: 2, hour: 23, minute: 59 });
    const after = at({ day: 3, hour: 0, minute: 1 });
    expect(parse({ text: 'tomorrow at 9 x', now: before }).dueAt).toBe(at({ day: 3, hour: 9 }));
    expect(parse({ text: 'tomorrow at 9 x', now: after }).dueAt).toBe(at({ day: 4, hour: 9 }));
    expect(parse({ text: 'alle 7 sveglia', now: after }).dueAt).toBe(at({ day: 3, hour: 7 }));
  });

  it('keeps today inside today at the end of the day', () => {
    const now = at({ day: 2, hour: 23, minute: 20 });
    const last = at({ day: 2, hour: 23, minute: 59 });
    expect(parse({ text: 'today check the relay', now }).dueAt).toBe(last);
    expect(parse({ text: 'tonight check the relay', now }).dueAt).toBe(last);
  });

  it('gives an hour that the spring change skips the next real one', () => {
    const now = new Date(2026, 2, 28, 12).getTime();
    expect(parse({ text: 'domani alle 02:30 deploy', now }).dueAt).toBe(
      new Date(2026, 2, 29, 2, 30).getTime(),
    );
  });
});

describe('what is lit is what goes', () => {
  it.each([
    ['call Robin next monday, then Mara', 'call Robin then Mara', ['next monday']],
    ['send the invoice by friday', 'send the invoice', ['by friday']],
    ['ship it by end of day', 'ship it', ['by end of day']],
    ['gio 14 gennaio demo', 'demo', ['gio 14 gennaio']],
    ['send it tomorrow to 3 people', 'send it to 3 people', ['tomorrow']],
    ['domani #payments-api alle 9 rilascio', '#payments-api rilascio', ['domani', 'alle 9']],
    ['entro domani mandare il preventivo', 'mandare il preventivo', ['entro domani']],
    ['Tomorrow: ship  payments-api', 'ship  payments-api', ['Tomorrow']],
    ['ricordami domani alle 9 di chiamare Robin', 'chiamare Robin', ['domani', 'alle 9']],
  ])('cuts only the lit words of "%s"', (text, left, lit) => {
    const result = parse({ text });
    expect(result.text).toBe(left);
    expect(result.lit).toEqual(lit);
    expect(result.fullText).toBe(text);
  });

  it('keeps the words of a line that comes back, since it reminds once', () => {
    const result = parse({ text: 'check the backups every friday at 10' });
    expect(result.dueAt).toBe(at({ day: 4, hour: 10 }));
    expect(result.text).toBe('check the backups every friday');
  });
});
