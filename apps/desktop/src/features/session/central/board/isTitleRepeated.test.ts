import { describe, expect, it } from 'vitest';
import { isTitleRepeated } from './isTitleRepeated';

describe('isTitleRepeated', () => {
  it('sees the same words in another case', () => {
    expect(isTitleRepeated({ title: 'Ready for work', word: 'ready for work ' })).toBe(true);
  });

  it('keeps a word that says something else', () => {
    expect(isTitleRepeated({ title: 'Ready for work', word: 'Merged' })).toBe(false);
  });
});
