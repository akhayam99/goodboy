// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { snapNamesOf } from './snapNamesOf';

const NAMES = [
  'ledger-core',
  'notify-relay',
  'payments-api',
  'fix-ledger-sync',
  'main',
  'Northwind',
];

const snap = (text: string): string => snapNamesOf({ text, names: NAMES });

describe('snapNamesOf', () => {
  it.each([
    ['Leggercore', 'ledger-core'],
    ['Legger Core', 'ledger-core'],
    ['legger-core', 'ledger-core'],
    ['notifi-relay', 'notify-relay'],
    ['notifier-relay', 'notify-relay'],
    ['Payments App', 'payments-api'],
    ['Payments Happy', 'payments-api'],
    ['payment-api', 'payments-api'],
    ['fix, legger, sink', 'fix-ledger-sync'],
  ])('snaps %s to %s', (heard, name) => {
    expect(snap(heard)).toBe(name);
  });

  it('snaps inside a phrase and keeps the words around it and the punctuation after it', () => {
    expect(snap('mergia la PR di Payments App.')).toBe('mergia la PR di payments-api.');
    expect(snap('deploy notifier-relay to staging')).toBe('deploy notify-relay to staging');
  });

  it('never snaps a common word or a part of a name', () => {
    expect(snap('open the core')).toBe('open the core');
    expect(snap('open the app')).toBe('open the app');
    expect(snap('go to main')).toBe('go to main');
    expect(snap('read the mail')).toBe('read the mail');
    expect(snap('open the ledger')).toBe('open the ledger');
    expect(snap('archivia questa sessione')).toBe('archivia questa sessione');
  });

  it('leaves the text alone when there are no names', () => {
    expect(snapNamesOf({ text: 'Legger Core', names: [] })).toBe('Legger Core');
  });
});
