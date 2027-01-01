import { describe, expect, it } from 'vitest';
import { isBlankTextItem } from './isBlankTextItem';

describe('isBlankTextItem', () => {
  it('reads the text of an item once, however often the chat asks', () => {
    let reads = 0;
    const item = {
      get text() {
        reads += 1;
        return 'The ledger is settled.';
      },
    };

    expect([1, 2, 3].map(() => isBlankTextItem({ item }))).toEqual([false, false, false]);
    expect(reads).toBe(1);
  });

  it('tells a text that only holds markers from one with words', () => {
    expect(isBlankTextItem({ item: { text: '   ' } })).toBe(true);
    expect(isBlankTextItem({ item: { text: 'Done.' } })).toBe(false);
  });
});
