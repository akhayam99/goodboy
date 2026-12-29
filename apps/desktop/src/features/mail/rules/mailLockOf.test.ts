import { describe, expect, it } from 'vitest';
import { mailKindOf } from './mailKindOf';
import { MAIL_LOCK_CASES } from './testing/MAIL_LOCK_CASES';
import { mailOf } from './testing/mailOf';

const LIST = { 'list-unsubscribe': '<https://acme.example/u>' };
const { held: HELD, open: OPEN } = MAIL_LOCK_CASES;

describe('a mail with a code or a sign-in link', () => {
  it.each(HELD)('is private: %s / %s / %s', (from, subject, text) => {
    expect(mailKindOf({ mail: mailOf({ from, subject, text }) })).toBe('private');
  });

  it.each(HELD)('stays private on a list: %s / %s / %s', (from, subject, text) => {
    expect(mailKindOf({ mail: mailOf({ from, subject, text, headers: LIST }) })).toBe('private');
  });

  it.each(OPEN)('is open: %s / %s / %s', (from, subject, text) => {
    expect(mailKindOf({ mail: mailOf({ from, subject, text }) })).not.toBe('private');
  });
});
