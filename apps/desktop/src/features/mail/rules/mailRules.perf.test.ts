import { describe, expect, it } from 'vitest';
import { mailRowsOf } from './mailRowsOf';
import { MAIL_CONTEXT } from './testing/MAIL_CONTEXT';
import { mailOf } from './testing/mailOf';

const BUDGET_MS = 250;
const MONTH_BUDGET_MS = 1500;
const RUNS = 3;

describe('mail rules in time', () => {
  it.each([
    ['thanks', 'grazie '.repeat(20_000)],
    ['words', 'your a '.repeat(20_000)],
    ['quotes', `On ${'a '.repeat(40_000)}`],
    ['letters', 'a'.repeat(90_000)],
    ['digits', '1 is your '.repeat(9_000)],
    ['links', 'https://github.com/a/b/pull/'.repeat(4_000)],
    ['keys', 'AAAAAAAAAA-'.repeat(8_000)],
    ['years after a cue', 'code 2027 '.repeat(9_000)],
    ['split digits', 'pin 1 2 3 '.repeat(9_000)],
    ['link paths', 'https://a.example/login?'.repeat(4_000)],
    ['one link', `https://a.example/verify/${'a-'.repeat(45_000)}`],
    ['passwords', 'password: '.repeat(9_000)],
    ['verify', 'verify your '.repeat(8_000)],
    ['verify and account', 'verify your account by january '.repeat(3_000)],
    ['money in', 'you received '.repeat(7_000)],
    ['money sent', 'sent you 48.00 '.repeat(6_000)],
    ['payments', 'payment of 1.000,00 '.repeat(5_000)],
    ['deadlines', 'deadline within 30 '.repeat(5_000)],
    ['presses', 'click to sign '.repeat(7_000)],
    ['offers', 'use code BF2026XX 20% off '.repeat(4_000)],
  ])('stays fast on repeated %s', (_, text) => {
    const from = 'no-reply@unknown.example';
    const mails = [
      mailOf({ id: 'a', from, subject: `Re: ${text}`, text }),
      mailOf({ id: 'b', subject: text, text }),
    ];
    const times = Array.from({ length: RUNS }, () => {
      const start = performance.now();
      mailRowsOf({ mails, context: MAIL_CONTEXT });
      return performance.now() - start;
    });
    expect(Math.min(...times)).toBeLessThan(BUDGET_MS);
  });

  it('sorts three thousand mails of a month in time', () => {
    const mails = Array.from({ length: 3000 }, (_, index) =>
      mailOf({
        id: `${index}`,
        from: `p${index % 200}@northwind.example`,
        subject: index % 3 === 0 ? `Topic ${index % 500}` : `Re: Topic ${index % 500}`,
        text: 'Can you check the export before Friday?',
        refs: index % 3 === 1 ? [`${index - 1}`] : [],
        hoursAgo: (3000 - index) / 5,
      }),
    );
    const start = performance.now();
    expect(mailRowsOf({ mails, context: MAIL_CONTEXT }).length).toBeGreaterThan(200);
    expect(performance.now() - start).toBeLessThan(MONTH_BUDGET_MS);
  });
});
