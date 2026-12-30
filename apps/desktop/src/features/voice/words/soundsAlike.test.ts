// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { soundsAlike } from './soundsAlike';

type Row = readonly [string, string, string];

const ALIKE: ReadonlyArray<Row> = [
  ['en', 'ledger core', 'ledger-core'],
  ['en', 'Ledger Core', 'ledgerCore'],
  ['en', 'legger core', 'ledger-core'],
  ['en', 'ledger cor', 'ledger-core'],
  ['en', 'lejer core', 'ledger-core'],
  ['en', 'Harbour line', 'Harborline'],
  ['en', 'harbor line', 'Harborline'],
  ['en', 'Harbor Lane', 'Harborline'],
  ['en', 'harbourline', 'Harborline'],
  ['en', 'north wind', 'Northwind'],
  ['en', 'North win', 'Northwind'],
  ['en', 'northwynd', 'Northwind'],
  ['en', 'acne', 'Acme'],
  ['en', 'ack me', 'Acme'],
  ['en', 'akme', 'Acme'],
  ['en', 'Cascade ya', 'Cascadia'],
  ['en', 'kaskadia', 'Cascadia'],
  ['en', 'Cascade', 'Cascadia'],
  ['en', 'Cascadea', 'Cascadia'],
  ['en', 'notify really', 'notify-relay'],
  ['en', 'notifi relay', 'notify-relay'],
  ['en', 'notify relay', 'notify_relay'],
  ['en', 'payment sapi', 'payments-api'],
  ['en', 'payments a p i', 'payments-api'],
  ['en', 'web hook', 'webhook'],
  ['en', 'jason', 'JSON'],
  ['it', 'legger cor', 'ledger-core'],
  ['it', 'leger core', 'ledger-core'],
  ['it', 'arbor lain', 'Harborline'],
  ['it', 'Harbor line', 'Harborline'],
  ['it', 'nort uind', 'Northwind'],
  ['it', 'Nortwind', 'Northwind'],
  ['it', 'achme', 'Acme'],
  ['it', 'Acmè', 'Acme'],
  ['it', 'cascadìa', 'Cascadia'],
  ['it', 'Kascadia', 'Cascadia'],
  ['it', 'Cascaddia', 'Cascadia'],
  ['it', 'notifai rilei', 'notify-relay'],
  ['it', 'pagamenti core', 'pagamenti-core'],
  ['es', 'cascadia', 'Cascadia'],
  ['de', 'Nortwind', 'Northwind'],
];

const APART: ReadonlyArray<Row> = [
  ['en', 'quick', 'fast'],
  ['en', 'the team', 'Northwind'],
  ['en', 'ledger', 'ledger-core'],
  ['en', 'core', 'ledger-core'],
  ['en', 'ledger store', 'ledger-core'],
  ['en', 'payments', 'payments-api'],
  ['en', 'payments page', 'payments-api'],
  ['en', 'notify', 'notify-relay'],
  ['en', 'Harborside', 'Harborline'],
  ['en', 'harbor', 'Harborline'],
  ['en', 'south wind', 'Northwind'],
  ['en', 'northern', 'Northwind'],
  ['en', 'Arcadia', 'Cascadia'],
  ['en', 'server', 'service'],
  ['en', 'session', 'section'],
  ['en', 'chat', 'cat'],
  ['en', 'batch', 'back'],
  ['en', 'card', 'code'],
  ['en', 'main', 'man'],
  ['en', 'merge', 'purge'],
  ['en', 'commit', 'comment'],
  ['en', 'branch', 'bench'],
  ['en', 'push', 'pull'],
  ['en', 'test', 'text'],
  ['en', 'review', 'preview'],
  ['en', 'deploy', 'destroy'],
  ['en', 'Monday', 'Tuesday'],
  ['en', 'approve', 'improve'],
  ['it', 'progetto', 'prodotto'],
  ['it', 'chiudi', 'apri'],
  ['it', 'cliente', 'Cascadia'],
  ['it', 'riunione', 'relazione'],
  ['it', 'questa', 'quella'],
  ['it', 'domani', 'ieri'],
  ['it', 'pagamenti', 'payments-api'],
  ['it', 'conto', 'costo'],
  ['es', 'puerto', 'Harborline'],
  ['en', '', 'Acme'],
  ['en', '2026', 'Acme'],
];

describe('soundsAlike', () => {
  it.each(ALIKE)('[%s] takes "%s" for %s', (language, heard, word) => {
    expect(soundsAlike({ heard, word, language })).toBe(true);
  });

  it.each(APART)('[%s] keeps "%s" and "%s" apart', (language, heard, word) => {
    expect(soundsAlike({ heard, word, language })).toBe(false);
  });

  it('stays quick on a very long word', () => {
    const long = 'ledger'.repeat(200);
    expect(soundsAlike({ heard: `${long}core`, word: long, language: 'en' })).toBe(false);
  });
});
