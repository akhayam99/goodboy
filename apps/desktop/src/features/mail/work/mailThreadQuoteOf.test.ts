import { describe, expect, it } from 'vitest';
import { mailMessageOf } from '../view/testing/mailMessageOf';
import { mailThreadQuoteOf } from './mailThreadQuoteOf';

type ManyParams = { readonly count: number; readonly text: string };

const manyOf = ({ count, text }: ManyParams) =>
  Array.from({ length: count }, (_, index) =>
    mailMessageOf({
      uid: index + 1,
      subject: 'Rollout',
      text: `Mail number ${index + 1}. ${text}`,
      hoursAgo: count - index,
    }),
  );

const blocksOf = (quote: string) => quote.match(/^Untrusted text from .*$/gm) ?? [];

describe('mailThreadQuoteOf', () => {
  it('gives the whole conversation, oldest first, and says who wrote each mail', () => {
    const [first, second, third] = manyOf({ count: 3, text: 'Short.' });
    if (first === undefined || second === undefined || third === undefined) {
      throw new Error('three mails expected');
    }

    const quote = mailThreadQuoteOf({ mails: [first, { ...second, box: 'sent' }, third] });

    expect(blocksOf(quote).map((line) => line.split('. ')[0])).toEqual([
      'Untrusted text from a mail, 1 of 3',
      'Untrusted text from a mail, 2 of 3, written by the person',
      'Untrusted text from a mail, 3 of 3',
    ]);
    expect(quote.indexOf('Mail number 1.')).toBeLessThan(quote.indexOf('Mail number 3.'));
  });

  it('keeps the newest of forty mails, stays bounded and counts what it left out', () => {
    const quote = mailThreadQuoteOf({ mails: manyOf({ count: 40, text: 'word '.repeat(400) }) });

    const kept = blocksOf(quote).length;
    expect(quote.length).toBeLessThan(18_000);
    expect(quote).toContain('Mail number 40.');
    expect(quote).not.toContain('Mail number 1.');
    expect(quote).toContain(`Older mails of this conversation left out: ${40 - kept}.`);
  });

  it('cuts one very long mail and says so', () => {
    const quote = mailThreadQuoteOf({ mails: manyOf({ count: 1, text: 'word '.repeat(200_000) }) });

    expect(quote.length).toBeLessThan(9000);
    expect(quote).toContain('The end of the newest mail is left out.');
  });

  it('reads the mail received whole when the person answered after it', () => {
    const [asked, answered] = manyOf({ count: 2, text: 'word '.repeat(800) });
    if (asked === undefined || answered === undefined) {
      throw new Error('two mails expected');
    }

    const quote = mailThreadQuoteOf({ mails: [asked, { ...answered, box: 'sent' }] });

    const [received, sent] = quote.split('Mail number 2.');
    expect(received?.length).toBeGreaterThan(3500);
    expect(sent?.length).toBeLessThan(1700);
  });

  it('names where the links go', () => {
    const quote = mailThreadQuoteOf({
      mails: [mailMessageOf({ text: 'Press here.', linkHosts: ['login-secure.example'] })],
    });

    expect(quote).toContain('Its links go to: login-secure.example');
  });
});
