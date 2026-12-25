import { describe, expect, it } from 'vitest';
import { mailKindOf } from './mailKindOf';
import { githubMailOf } from './testing/githubMailOf';
import { mailOf } from './testing/mailOf';

const SERVICE = 'no-reply@acme.example';

describe('mailKindOf', () => {
  it.each([
    ['Your sign in code', ''],
    ['Sign in to Acme', 'Click the link to sign in. It expires in 15 minutes.'],
    ['481920 is your Acme code', ''],
    ['Welcome back', 'Il tuo codice di accesso è 118822'],
    ['Reimposta la password', ''],
  ])('keeps the automatic mail "%s" private', (subject, text) => {
    expect(mailKindOf({ mail: mailOf({ from: SERVICE, subject, text }) })).toBe('private');
  });

  it('keeps a code private when the sender looks like a person', () => {
    const from = 'hello@acme.example';
    const titled = mailOf({ from, subject: 'Codice di sicurezza', text: '118822' });
    const inText = mailOf({ from, subject: 'Hi', text: '914 220. Your code expires soon.' });
    expect(mailKindOf({ mail: titled })).toBe('private');
    expect(mailKindOf({ mail: inText })).toBe('private');
  });

  it('leaves a person who talks about a code a person', () => {
    const mail = mailOf({ subject: 'the code you sent', text: 'Your code is clean, I like it.' });
    expect(mailKindOf({ mail })).toBe('person');
  });

  it('never trusts a host mail that is not verified or not from the host', () => {
    const subject = '[harborline/ledger-core] Run failed: checks - main (4e1f2ab)';
    const forged = githubMailOf({ reason: 'ci_activity', subject, isVerified: false });
    const stranger = githubMailOf({ reason: 'ci_activity', subject, from: 'eve@unknown.example' });
    expect(mailKindOf({ mail: forged })).toBe('notice');
    expect(mailKindOf({ mail: stranger })).toBe('person');
  });

  it.each([
    ['notice', 'Il tuo ordine è stato spedito'],
    ['notice', 'Scheduled maintenance on 14 January'],
    ['news', 'What changed in December'],
  ])('reads a mail with an unsubscribe link as %s', (kind, subject) => {
    const headers = { 'list-unsubscribe': '<https://acme.example/u>' };
    expect(mailKindOf({ mail: mailOf({ from: SERVICE, subject, headers }) })).toBe(kind);
  });

  it('reads a service address with a longer name as a notice', () => {
    const mail = mailOf({ from: 'shipment-tracking@acme.example', subject: 'Arriving today' });
    expect(mailKindOf({ mail })).toBe('notice');
  });

  it('reads an away reply as a notice', () => {
    const mail = mailOf({ subject: 'Risposta automatica: Access', text: 'Serve altro?' });
    expect(mailKindOf({ mail })).toBe('notice');
  });
});
