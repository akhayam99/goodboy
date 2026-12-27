import { describe, expect, it } from 'vitest';
import { hasPointer } from './hasPointer';

describe('hasPointer', () => {
  it.each([
    'fix them',
    'sistemali',
    'provare a sistemarli',
    'fai questo e poi il push',
    'undo that',
  ])('finds a word that stands for something else in %s', (text) => {
    expect(hasPointer({ text })).toBe(true);
  });

  it.each([
    'use the code review skill on this pull request',
    'committa queste modifiche',
    'lanciare i test',
    'why the guard fails',
  ])('finds none in %s', (text) => {
    expect(hasPointer({ text })).toBe(false);
  });
});
