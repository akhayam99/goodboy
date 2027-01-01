import { describe, expect, it } from 'vitest';
import { ratioToReference } from '@goodboy/types/testing';
import { mailRowsOf } from './mailRowsOf';
import { MAIL_CONTEXT } from './testing/MAIL_CONTEXT';
import { mailOf } from './testing/mailOf';

const SAMPLES = 5;
const MOST_FOR_TWICE_THE_TEXT = 3;
const PLAIN_SORTS = 10;
const MOST_TIMES_THE_PLAIN_SORTS = 7;

type MailsParams = {
  readonly text: string;
};

const hostileMailsOf = ({ text }: MailsParams) => [
  mailOf({ id: 'a', from: 'no-reply@unknown.example', subject: `Re: ${text}`, text }),
  mailOf({ id: 'b', subject: text, text }),
];

const sortTimeOf = ({ text }: MailsParams): number => {
  const mails = hostileMailsOf({ text });
  const startedAt = performance.now();
  mailRowsOf({ mails, context: MAIL_CONTEXT });
  return performance.now() - startedAt;
};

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
  ])('takes about twice as long for twice the text of repeated %s', (_, text) => {
    const once: Array<number> = [];
    const twice: Array<number> = [];
    for (let sample = 0; sample < SAMPLES; sample += 1) {
      once.push(sortTimeOf({ text }));
      twice.push(sortTimeOf({ text: text + text }));
    }

    expect(Math.min(...twice) / Math.min(...once)).toBeLessThan(MOST_FOR_TWICE_THE_TEXT);
  });

  it('sorts three thousand mails of a month in a few times ten plain sorts of them', async () => {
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
    const plainSort = () => {
      const byTopic = new Map<string, Array<string>>();
      for (const mail of mails) {
        const topic = mail.subject.toLowerCase().replace(/^(?:re|fwd?):\s*/, '');
        const words = `${topic} ${mail.text}`.match(/[a-z]+/g) ?? [];
        byTopic.set(topic, [...(byTopic.get(topic) ?? []), words.join(' ')]);
      }
      return [...byTopic.entries()].sort(([left], [right]) => left.localeCompare(right, 'en'));
    };
    const { ratio, detail } = await ratioToReference({
      subject: () => {
        expect(mailRowsOf({ mails, context: MAIL_CONTEXT }).length).toBeGreaterThan(200);
      },
      reference: () => Array.from({ length: PLAIN_SORTS }, plainSort),
    });

    expect(ratio, detail).toBeLessThan(MOST_TIMES_THE_PLAIN_SORTS);
  });
});
