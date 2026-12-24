import { describe, expect, it } from 'vitest';
import { areKeysSaid } from './areKeysSaid';

describe('areKeysSaid', () => {
  it.each([
    ['y', 'premi Y'],
    ['y', 'press y in the terminal'],
    ['enter', 'no, premi invio.'],
    ['y, enter', 'premi y, poi invio'],
    ['ctrl c', 'premi control c nel terminale'],
    ['down, down, enter', 'giù, giù, invio'],
  ])('finds %s in "%s"', (keys, said) => {
    expect(areKeysSaid({ keys, said })).toBe(true);
  });

  it.each([
    ['y', 'rispondi quello che serve'],
    ['n', 'premi y'],
    ['enter, y', 'premi y, poi invio'],
    ['y', 'cosa succede se premo y?'],
    ['y', 'you decide'],
    ['nothing', 'premi y'],
  ])('does not find %s in "%s"', (keys, said) => {
    expect(areKeysSaid({ keys, said })).toBe(false);
  });
});
