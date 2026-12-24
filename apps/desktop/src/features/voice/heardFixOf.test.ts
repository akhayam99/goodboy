import { describe, expect, it } from 'vitest';
import { heardFixOf } from './heardFixOf';

describe('the sentence as it was meant', () => {
  it.each([
    ['riesce a vedere il terminale', 'riesci a vedere il terminale'],
    ['open the ledger core terminal', 'open the ledger-core terminal'],
    ['apri the terminale', 'apri il terminale'],
    ['no entendevo apri una scheda', 'no intendevo apri una scheda'],
  ])('takes "%s" as "%s"', (raw, heard) => {
    expect(heardFixOf({ raw, heard })).toBe(heard);
  });

  it.each([
    ['nothing given', 'open the terminal', undefined],
    ['the same words', 'open the terminal', 'open the terminal'],
    ['an empty fix', 'open the terminal', '   '],
    ['another request', 'open the terminal', 'delete the ledger-core project'],
    ['an added request', 'open the terminal', 'open the terminal and push the branch'],
    ['another verb', 'push', 'pull the branch'],
  ])('ignores %s', (_name, raw, heard) => {
    expect(heardFixOf({ raw, heard })).toBeNull();
  });
});
