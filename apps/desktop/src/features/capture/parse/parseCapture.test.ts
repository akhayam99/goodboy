import { describe, expect, it } from 'vitest';
import { parseCapture } from './parseCapture';

const NOW = new Date(2026, 11, 2, 11, 20, 40, 500).getTime();

type AtParams = {
  readonly day: number;
  readonly hour: number;
  readonly minute?: number;
  readonly month?: number;
};

const at = ({ day, hour, minute = 0, month = 11 }: AtParams): number =>
  new Date(2026, month, day, hour, minute).getTime();

type ParseParams = {
  readonly text: string;
  readonly now?: number;
};

const parse = ({ text, now = NOW }: ParseParams) => {
  const result = parseCapture({ text, now });
  return { ...result, lit: result.spans.map(({ start, end }) => text.slice(start, end)) };
};

describe('parseCapture english', () => {
  it('reads tomorrow with a 10am clock and drops the date words', () => {
    const result = parse({ text: 'ping Teo about notify-relay tomorrow 10am' });
    expect(result.kind).toBe('reminder');
    expect(result.text).toBe('ping Teo about notify-relay');
    expect(result.dueAt).toBe(at({ day: 3, hour: 10 }));
    expect(result.lit).toEqual(['tomorrow', '10am']);
  });

  it('keeps the date words in the full text', () => {
    const result = parse({ text: 'Merge ledger-core in 2 hours' });
    expect(result.text).toBe('Merge ledger-core');
    expect(result.fullText).toBe('Merge ledger-core in 2 hours');
  });

  it('reads "tomorrow at 9" and a repo token', () => {
    const result = parse({ text: 'tomorrow at 9 review #payments-api' });
    expect(result.text).toBe('review #payments-api');
    expect(result.links).toEqual({ meeting: null, repo: 'payments-api' });
    expect(result.dueAt).toBe(at({ day: 3, hour: 9 }));
    expect(result.clockAmbiguity).toBeNull();
  });

  it('reads "remind me in 2 hours to" as a reminder two hours out', () => {
    const result = parse({ text: 'remind me in 2 hours to check #ledger-core CI' });
    expect(result.kind).toBe('reminder');
    expect(result.text).toBe('check #ledger-core CI');
    expect(result.dueAt).toBe(at({ day: 2, hour: 13, minute: 20 }));
  });

  it('reads minutes, glued units and spelled numbers', () => {
    expect(parse({ text: 'stretch in 30 min' }).dueAt).toBe(at({ day: 2, hour: 11, minute: 50 }));
    expect(parse({ text: 'stretch in 2h' }).dueAt).toBe(at({ day: 2, hour: 13, minute: 20 }));
    expect(parse({ text: 'stretch in five minutes' }).dueAt).toBe(
      at({ day: 2, hour: 11, minute: 25 }),
    );
    expect(parse({ text: 'stretch in an hour' }).dueAt).toBe(at({ day: 2, hour: 12, minute: 20 }));
  });

  it('reads days and weeks ahead at 09:00', () => {
    expect(parse({ text: 'invoice Acme in 3 days' }).dueAt).toBe(at({ day: 5, hour: 9 }));
    expect(parse({ text: 'invoice Acme in 2 weeks' }).dueAt).toBe(at({ day: 16, hour: 9 }));
  });

  it('reads a weekday with end of day, and "next" for the same weekday', () => {
    const friday = parse({ text: 'friday end of day demo for Northwind' });
    expect(friday.text).toBe('demo for Northwind');
    expect(friday.dueAt).toBe(at({ day: 4, hour: 18 }));
    expect(parse({ text: 'next wednesday review' }).dueAt).toBe(at({ day: 9, hour: 9 }));
    expect(parse({ text: 'on thurs standup notes' }).dueAt).toBe(at({ day: 3, hour: 9 }));
  });

  it('reads day after tomorrow, today and tonight', () => {
    expect(parse({ text: 'day after tomorrow sync' }).dueAt).toBe(at({ day: 4, hour: 9 }));
    expect(parse({ text: 'today at 5pm sync' }).dueAt).toBe(at({ day: 2, hour: 17 }));
    expect(parse({ text: 'tonight sync' }).dueAt).toBe(at({ day: 2, hour: 20 }));
    expect(parse({ text: 'tonight at 9 sync' }).dueAt).toBe(at({ day: 2, hour: 21 }));
  });

  it('reads noon, eod and spaced am and pm', () => {
    expect(parse({ text: 'lunch with Iris at noon' }).dueAt).toBe(at({ day: 2, hour: 12 }));
    expect(parse({ text: 'lunch with Iris tomorrow at noon' }).dueAt).toBe(
      at({ day: 3, hour: 12 }),
    );
    expect(parse({ text: 'send report eod' }).dueAt).toBe(at({ day: 2, hour: 18 }));
    expect(parse({ text: 'call Harborline at 5:30 pm' }).dueAt).toBe(
      at({ day: 2, hour: 17, minute: 30 }),
    );
  });

  it('moves an hour that has passed today to tomorrow, and says so', () => {
    const moved = parse({ text: 'standup notes by 08:00' });
    expect(moved.dueAt).toBe(at({ day: 3, hour: 8 }));
    expect(moved.isDueMoved).toBe(true);
    const today = parse({ text: 'standup notes today at 08:00' });
    expect(today.dueAt).toBe(at({ day: 3, hour: 8 }));
    expect(today.isDueMoved).toBe(true);
  });

  it('moves the same weekday to next week when its time passed', () => {
    const result = parse({ text: 'wednesday at 09:00 retro' });
    expect(result.dueAt).toBe(at({ day: 9, hour: 9 }));
    expect(result.isDueMoved).toBe(true);
  });

  it('makes a note of "note:" and keeps every word', () => {
    const result = parse({ text: 'note: Acme wants SSO before Q1 on friday @onboarding' });
    expect(result.kind).toBe('note');
    expect(result.text).toBe('Acme wants SSO before Q1 on friday @onboarding');
    expect(result.dueAt).toBeNull();
    expect(result.links).toEqual({ meeting: 'onboarding', repo: null });
  });

  it('makes a todo of a line with no date and a reminder of "remind me" alone', () => {
    const todo = parse({ text: 'reply to Iris about the Acme SSO question' });
    expect(todo.kind).toBe('todo');
    expect(todo.dueAt).toBeNull();
    const reminder = parse({ text: 'remind me to ship payments-api' });
    expect(reminder.kind).toBe('reminder');
    expect(reminder.text).toBe('ship payments-api');
    expect(reminder.dueAt).toBe(at({ day: 3, hour: 9 }));
    expect(reminder.isDueDefaulted).toBe(true);
  });
});

describe('parseCapture italian', () => {
  it('reads "domani alle 9" with a repo token', () => {
    const result = parse({ text: 'domani alle 9 rivedere #payments-api' });
    expect(result.kind).toBe('reminder');
    expect(result.text).toBe('rivedere #payments-api');
    expect(result.dueAt).toBe(at({ day: 3, hour: 9 }));
    expect(result.links.repo).toBe('payments-api');
    expect(result.lit).toEqual(['domani', 'alle 9']);
  });

  it('reads "alle 9 e mezza", "ore 9" and "ore 9:30"', () => {
    expect(parse({ text: 'domani alle 9 e mezza chiamare Acme' })).toMatchObject({
      text: 'chiamare Acme',
      dueAt: at({ day: 3, hour: 9, minute: 30 }),
      clockAmbiguity: null,
    });
    expect(parse({ text: 'domani ore 9 chiamare Acme' }).dueAt).toBe(at({ day: 3, hour: 9 }));
    expect(parse({ text: 'domani ore 9:30 chiamare Acme' }).dueAt).toBe(
      at({ day: 3, hour: 9, minute: 30 }),
    );
  });

  it('reads "tra" and "fra" with a number word or a digit and a unit', () => {
    expect(parse({ text: 'chiamare Teo tra due ore' })).toMatchObject({
      text: 'chiamare Teo',
      dueAt: at({ day: 2, hour: 13, minute: 20 }),
    });
    expect(parse({ text: 'chiamare Teo fra 10 minuti' }).dueAt).toBe(
      at({ day: 2, hour: 11, minute: 30 }),
    );
    expect(parse({ text: "chiamare Teo tra un'ora" }).dueAt).toBe(
      at({ day: 2, hour: 12, minute: 20 }),
    );
    expect(parse({ text: "chiamare Teo tra mezz'ora" }).dueAt).toBe(
      at({ day: 2, hour: 11, minute: 50 }),
    );
    expect(parse({ text: 'chiamare Teo tra 2 giorni' }).dueAt).toBe(at({ day: 4, hour: 9 }));
    expect(parse({ text: 'chiamare Teo tra due settimane' }).dueAt).toBe(at({ day: 16, hour: 9 }));
  });

  it('keeps "tra" and "ora" as words unless a unit or day word follows', () => {
    expect(parse({ text: 'tra poco ci sentiamo' })).toMatchObject({
      kind: 'todo',
      text: 'tra poco ci sentiamo',
    });
    expect(parse({ text: 'ora devo chiamare Acme' })).toMatchObject({
      kind: 'todo',
      text: 'ora devo chiamare Acme',
    });
    expect(parse({ text: 'tra 5 file da rivedere' }).kind).toBe('todo');
    expect(parse({ text: 'ora 5' }).kind).toBe('todo');
  });

  it('reads dopodomani, oggi, stasera, domattina and stamattina', () => {
    expect(parse({ text: 'dopodomani inviare il piano' }).dueAt).toBe(at({ day: 4, hour: 9 }));
    expect(parse({ text: 'oggi alle 17 inviare il piano' }).dueAt).toBe(at({ day: 2, hour: 17 }));
    expect(parse({ text: 'stasera cena' }).dueAt).toBe(at({ day: 2, hour: 20 }));
    expect(parse({ text: 'stasera alle 9 cena' }).dueAt).toBe(at({ day: 2, hour: 21 }));
    expect(parse({ text: 'domattina chiamare Northwind' }).dueAt).toBe(at({ day: 3, hour: 9 }));
    expect(parse({ text: 'stamattina chiamare Northwind' }).dueAt).toBeNull();
    expect(
      parse({ text: 'stamattina chiamare Northwind', now: at({ day: 2, hour: 7 }) }).dueAt,
    ).toBe(at({ day: 2, hour: 9 }));
    expect(parse({ text: 'domattina alle 8 chiamare Northwind' }).dueAt).toBe(
      at({ day: 3, hour: 8 }),
    );
  });

  it('reads mezzogiorno and fine giornata', () => {
    expect(parse({ text: 'a mezzogiorno pranzo' })).toMatchObject({
      text: 'pranzo',
      dueAt: at({ day: 2, hour: 12 }),
    });
    expect(parse({ text: 'domani mezzogiorno pranzo' }).dueAt).toBe(at({ day: 3, hour: 12 }));
    expect(parse({ text: 'venerdì fine giornata demo' })).toMatchObject({
      text: 'demo',
      dueAt: at({ day: 4, hour: 18 }),
    });
  });

  it.each([
    ['send the invoices on 4th February', 'send the invoices'],
    ['send the invoices in the 4th February', 'send the invoices'],
    ['send the invoices on the 4th of February', 'send the invoices'],
    ['send the invoices by Feb 4', 'send the invoices'],
    ['manda le fatture il 4 febbraio', 'manda le fatture'],
    ['entro il quattro febbraio manda le fatture', 'manda le fatture'],
  ])('reads the day and the month in "%s"', (text, left) => {
    const result = parse({ text });
    expect(result.text).toBe(left);
    expect(result.isDueDefaulted).toBe(false);
    expect(result.dueAt).toBe(new Date(2027, 1, 4, 9, 0).getTime());
  });

  it('keeps a date still ahead in this year, a given year and a given hour', () => {
    expect(parse({ text: 'demo il 20 dicembre alle 15:30' }).dueAt).toBe(
      at({ day: 20, hour: 15, minute: 30 }),
    );
    expect(parse({ text: 'demo 1 marzo 2028' }).dueAt).toBe(new Date(2028, 2, 1, 9, 0).getTime());
    expect(parse({ text: 'demo on 29 February' }).dueAt).toBe(
      new Date(2028, 1, 29, 9, 0).getTime(),
    );
  });

  it('puts a date that is today at the next hour', () => {
    expect(parse({ text: 'demo on December 2nd' }).dueAt).toBe(at({ day: 2, hour: 12 }));
  });

  it('leaves a day that does not exist and the verb "may" in the text', () => {
    expect(parse({ text: 'demo on 31 February' }).dueAt).toBeNull();
    expect(parse({ text: 'we may 5x the retries' }).dueAt).toBeNull();
    expect(parse({ text: 'this may 5 times fail' }).dueAt).toBeNull();
    expect(parse({ text: 'review 4 may' }).kind).toBe('reminder');
  });

  it('reads weekdays with and without the accent and with "prossimo"', () => {
    expect(parse({ text: 'venerdì demo' }).dueAt).toBe(at({ day: 4, hour: 9 }));
    expect(parse({ text: 'venerdi demo' }).dueAt).toBe(at({ day: 4, hour: 9 }));
    expect(parse({ text: 'il venerdì demo' })).toMatchObject({
      text: 'demo',
      dueAt: at({ day: 4, hour: 9 }),
    });
    expect(parse({ text: 'lunedì prossimo demo' })).toMatchObject({
      text: 'demo',
      dueAt: at({ day: 7, hour: 9 }),
    });
    expect(parse({ text: 'mercoledì prossimo demo' }).dueAt).toBe(at({ day: 9, hour: 9 }));
    expect(parse({ text: 'prossimo martedì demo' }).dueAt).toBe(at({ day: 8, hour: 9 }));
    expect(parse({ text: 'sabato demo' }).dueAt).toBe(at({ day: 5, hour: 9 }));
    expect(parse({ text: 'domenica demo' }).dueAt).toBe(at({ day: 6, hour: 9 }));
    expect(parse({ text: 'giovedì demo' }).dueAt).toBe(at({ day: 3, hour: 9 }));
  });

  it('reads "ricordami di" as a reminder and "nota:" as a note', () => {
    expect(parse({ text: 'ricordami di chiamare Acme' })).toMatchObject({
      kind: 'reminder',
      text: 'chiamare Acme',
      isDueDefaulted: true,
    });
    expect(parse({ text: 'nota: Northwind vuole i log ogni settimana @roadmap' })).toMatchObject({
      kind: 'note',
      text: 'Northwind vuole i log ogni settimana @roadmap',
      links: { meeting: 'roadmap', repo: null },
    });
  });

  it('reads a spelled hour after a lead word and the spoken one', () => {
    expect(parse({ text: 'domani alle nove riunione' }).dueAt).toBe(at({ day: 3, hour: 9 }));
    expect(parse({ text: "domani all'una e mezza riunione" }).dueAt).toBe(
      at({ day: 3, hour: 13, minute: 30 }),
    );
  });
});

describe('parseCapture ambiguity and defaults', () => {
  it('says 05:00 or 17:00 for "alle 5" and picks the next one still ahead', () => {
    const result = parse({ text: 'chiamare Teo alle 5' });
    expect(result.dueAt).toBe(at({ day: 2, hour: 17 }));
    expect(result.clockAmbiguity).toEqual({
      morningAt: at({ day: 2, hour: 5 }),
      eveningAt: at({ day: 2, hour: 17 }),
    });
    const early = parse({ text: 'chiamare Teo alle 5', now: at({ day: 2, hour: 3 }) });
    expect(early.dueAt).toBe(at({ day: 2, hour: 5 }));
  });

  it('does not call an explicit 24 hour, am, pm or minute clock ambiguous', () => {
    expect(parse({ text: 'alle 17 chiamare' }).clockAmbiguity).toBeNull();
    expect(parse({ text: 'at 5pm call' }).clockAmbiguity).toBeNull();
    expect(parse({ text: 'alle 05:30 chiamare' }).clockAmbiguity).toBeNull();
    expect(parse({ text: 'alle 9:30 chiamare' }).clockAmbiguity).toBeNull();
    expect(parse({ text: 'alle 12 chiamare' }).clockAmbiguity).toBeNull();
  });

  it('leaves a lone number in the text', () => {
    expect(parse({ text: 'review 3 PRs for ledger-core' })).toMatchObject({
      kind: 'todo',
      text: 'review 3 PRs for ledger-core',
    });
  });

  it('keeps the whole line when nothing but date words is typed', () => {
    expect(parse({ text: 'domani alle 9' }).text).toBe('domani alle 9');
  });

  it('keeps the first link of each kind and leaves the others as text', () => {
    const result = parse({ text: 'review #payments-api #ledger-core #123 @Harborline' });
    expect(result.links).toEqual({ meeting: 'Harborline', repo: 'payments-api' });
    expect(result.text).toBe('review #payments-api #ledger-core #123 @Harborline');
  });
});

describe('parseCapture input safety', () => {
  it('resolves prototype names typed as words to nothing', () => {
    const words = [
      'constructor',
      'toString',
      'hasOwnProperty',
      '__proto__',
      'valueOf',
      'prototype',
    ];
    const result = parse({ text: words.join(' ') });
    expect(result).toMatchObject({ kind: 'todo', dueAt: null, text: words.join(' ') });
    expect(result.lit).toEqual([]);
    const lead = parse({ text: `tra ${words.join(' tra ')} in constructor at toString` });
    expect(lead.kind).toBe('todo');
  });

  it('splits on tab, no-break space and runs of whitespace', () => {
    const result = parse({ text: 'domani\talle 9 rivedere\n  #payments-api' });
    expect(result.dueAt).toBe(at({ day: 3, hour: 9 }));
    expect(result.text).toBe('rivedere\n  #payments-api');
  });

  it('normalises to NFC and accepts the decomposed and the unaccented form', () => {
    const decomposed = 'venerdì demo';
    expect(parse({ text: decomposed }).dueAt).toBe(at({ day: 4, hour: 9 }));
    expect(parse({ text: decomposed }).lit).toEqual([decomposed.slice(0, -' demo'.length)]);
  });

  it('accepts a typographic apostrophe in "un’ora"', () => {
    expect(parse({ text: 'chiamare Teo tra un’ora' }).dueAt).toBe(
      at({ day: 2, hour: 12, minute: 20 }),
    );
  });

  it('reads a date after a long line of marks and spaces', () => {
    const long = `${'@a'.repeat(5000)} ${'. '.repeat(20000)} domani`;
    expect(parse({ text: long }).kind).toBe('reminder');
  });
});

describe('parseCapture clock capture', () => {
  it('gives the same result for the same captured now', () => {
    const text = 'oggi rivedere #payments-api';
    const now = new Date(2026, 11, 2, 23, 59, 59, 999).getTime();
    expect(parse({ text, now })).toEqual(parse({ text, now }));
  });

  it('would differ across a minute boundary without a captured now', () => {
    const text = 'tra 1 minuto controllare ledger-core';
    const before = new Date(2026, 11, 2, 11, 20, 59, 999).getTime();
    const after = before + 2;
    expect(parse({ text, now: before }).dueAt).toBe(at({ day: 2, hour: 11, minute: 21 }));
    expect(parse({ text, now: after }).dueAt).toBe(at({ day: 2, hour: 11, minute: 22 }));
  });

  it('would differ across midnight without a captured now', () => {
    const text = 'oggi controllare notify-relay';
    const before = new Date(2026, 11, 2, 23, 59, 59, 999).getTime();
    expect(parse({ text, now: before }).dueAt).not.toBe(parse({ text, now: before + 2 }).dueAt);
  });
});

describe('parseCapture on a daylight saving day', () => {
  const dayBefore = (month: number, day: number) => new Date(2026, month, day, 22, 0).getTime();

  it('keeps the wall clock for "domani alle 9" over the autumn and spring changes', () => {
    expect(parse({ text: 'domani alle 9 demo', now: dayBefore(9, 24) }).dueAt).toBe(
      new Date(2026, 9, 25, 9, 0).getTime(),
    );
    expect(parse({ text: 'domani alle 9 demo', now: dayBefore(9, 31) }).dueAt).toBe(
      new Date(2026, 10, 1, 9, 0).getTime(),
    );
    expect(parse({ text: 'domani alle 9 demo', now: dayBefore(2, 28) }).dueAt).toBe(
      new Date(2026, 2, 29, 9, 0).getTime(),
    );
    expect(parse({ text: 'domani alle 9 demo', now: dayBefore(2, 7) }).dueAt).toBe(
      new Date(2026, 2, 8, 9, 0).getTime(),
    );
  });

  it('counts days by calendar fields for "tra 3 giorni" and a weekday', () => {
    expect(parse({ text: 'demo tra 3 giorni', now: dayBefore(9, 23) }).dueAt).toBe(
      new Date(2026, 9, 26, 9, 0).getTime(),
    );
    expect(parse({ text: 'demo lunedì prossimo', now: dayBefore(9, 24) }).dueAt).toBe(
      new Date(2026, 9, 26, 9, 0).getTime(),
    );
  });
});
