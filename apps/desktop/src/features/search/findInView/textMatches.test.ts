// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { textMatches } from './textMatches';

const wordsAt = (text: string, tokens: ReadonlyArray<string>): ReadonlyArray<string> =>
  textMatches({ text, tokens }).map(({ start, end }) => text.slice(start, end));

describe('textMatches', () => {
  it('finds a word at its start only, whatever the case', () => {
    expect(wordsAt('Total subtotal totalOf', ['total'])).toEqual(['Total', 'total']);
  });

  it('reads accents like the plain letter and gives back the written text', () => {
    expect(wordsAt('Perché, perche', ['perche'])).toEqual(['Perché', 'perche']);
  });

  it('gives the matches of two words in reading order', () => {
    expect(wordsAt('const total = const', ['total', 'const'])).toEqual(['const', 'total', 'const']);
  });
});
