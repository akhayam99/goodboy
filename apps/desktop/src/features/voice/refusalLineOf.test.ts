import { describe, expect, it } from 'vitest';
import { refusalLineOf } from './refusalLineOf';

const refused = { refusedWord: 'sì', word: 'mergia', isCutOff: false, isTalking: true } as const;

describe('the line of a refused word', () => {
  it('quotes what was heard and the word that works', () => {
    expect(refusalLineOf(refused)).toBe("“sì” isn't enough. Say “mergia”.");
  });

  it('asks to type it when nobody is talking', () => {
    expect(refusalLineOf({ ...refused, refusedWord: 'vai', word: 'yes', isTalking: false })).toBe(
      "“vai” isn't enough. Type “yes”.",
    );
  });

  it('says when the start of the word was lost', () => {
    expect(refusalLineOf({ ...refused, refusedWord: 'mergia', isCutOff: true })).toBe(
      'I missed the start of “mergia”. Say it again.',
    );
  });
});
