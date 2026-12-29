import { describe, expect, it } from 'vitest';
import { mailReadingLineOf } from './mailReadingLineOf';

const READING = {
  addresses: ['robin@harborline.example'],
  isWaking: false,
  isBusy: false,
  waitMs: 0,
};

describe('mailReadingLineOf', () => {
  it('names the one mailbox, and counts several', () => {
    expect(mailReadingLineOf(READING)).toBe(
      'Loading the last 30 days of robin@harborline.example.',
    );
    expect(
      mailReadingLineOf({ ...READING, addresses: ['robin@harborline.example', 'r@acme.example'] }),
    ).toBe('Loading the last 30 days of 2 mailboxes.');
  });

  it.each([
    [400, 'Next try within a minute.'],
    [60_000, 'Next try within a minute.'],
    [60_001, 'Next try within 2 minutes.'],
    [300_000, 'Next try within 5 minutes.'],
    [0, 'The read goes on by itself.'],
  ])('never promises a try sooner than the wait of %i ms', (waitMs, promise) => {
    expect(mailReadingLineOf({ ...READING, isBusy: true, isWaking: true, waitMs })).toBe(
      `Mail is busy with its own work. ${promise}`,
    );
  });

  it('says that Mail is loading while it starts', () => {
    expect(mailReadingLineOf({ ...READING, isWaking: true })).toBe(
      'Mail is still loading your messages.',
    );
  });
});
