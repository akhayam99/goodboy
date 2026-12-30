// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { snapNamesOf } from './snapNamesOf';
import { mendingWordsOf } from './words/mendingWordsOf';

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

  it.each([
    ['We ship to Harbour line, today', 'We ship to Harborline, today'],
    ["l'ordine dell'Arbor line di ieri", "l'ordine dell'Harborline di ieri"],
    ['"north wind" is late', '"Northwind" is late'],
    ['the ledger core and the ledger-core', 'the ledger-core and the ledger-core'],
    ['go north. Wind is strong', 'go north. Wind is strong'],
    ['north 4 wind', 'north 4 wind'],
    ['the harbor lines are long', 'the harbor lines are long'],
    ['Harbour life', 'Harbour life'],
    ['ask about the see I', 'ask about the see I'],
    ['open the borde', 'open the borde'],
    ['a web app of ours', 'a web app of ours'],
  ])('mends the words the person uses in %j into %j', (heard, mended) => {
    const words = ['Harborline', 'Northwind', 'ledger-core', 'CI', 'Bord', 'web3app'].map(
      (word) => ({ word, isLearned: true, usedAt: 0 }),
    );
    expect(snapNamesOf({ text: heard, names: [], words: mendingWordsOf({ words }) })).toBe(mended);
  });

  it.each([
    ['Sara', 'il lavoro sar\u00e0 pronto domani'],
    ['Sara', 'Sar\u00e0 pronto domani'],
    ['Steele', 'change the style of the card'],
    ['Steele', 'Done. Style is next'],
    ['Blake', 'a black border'],
    ['Diana', 'parlo di Anna'],
    ['Conte', 'vengo con te'],
    ['README', 'read me the answer'],
  ])('never lets the learned word %s spoil %j', (word, text) => {
    const words = mendingWordsOf({ words: [{ word, isLearned: true, usedAt: 0 }] });
    expect(snapNamesOf({ text, names: [], words })).toBe(text);
  });

  it.each([
    ['Cascadia', 'ask kaskadia today', 'ask Cascadia today'],
    ['Cascadia', 'Kaskadia is late', 'Cascadia is late'],
    ['Acme', 'we call acme today', 'we call Acme today'],
    ['Acme', 'we call Akme today', 'we call Acme today'],
    ['README', 'open the readme', 'open the README'],
  ])('still mends the learned word %s in %j', (word, heard, mended) => {
    const words = mendingWordsOf({ words: [{ word, isLearned: true, usedAt: 0 }] });
    expect(snapNamesOf({ text: heard, names: [], words })).toBe(mended);
  });

  it('leaves the text alone when there are no names', () => {
    expect(snapNamesOf({ text: 'Legger Core', names: [] })).toBe('Legger Core');
  });
});
