// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { heldOrderOf } from './heldOrderOf';

type ItemParams = {
  readonly item: string;
};

const keyOf = ({ item }: ItemParams): string => item;

describe('heldOrderOf', () => {
  it('keeps the order of the list while nothing is held', () => {
    expect(heldOrderOf({ items: ['b', 'a'], held: null, keyOf })).toEqual(['b', 'a']);
  });

  it('keeps the held order, puts new items after and forgets the ones that left', () => {
    expect(
      heldOrderOf({ items: ['new', 'c', 'b', 'a'], held: ['a', 'gone', 'b', 'c'], keyOf }),
    ).toEqual(['a', 'b', 'c', 'new']);
  });
});
