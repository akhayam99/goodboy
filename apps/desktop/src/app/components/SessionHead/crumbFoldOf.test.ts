import { describe, expect, it } from 'vitest';
import { crumbFoldOf } from './crumbFoldOf';

describe('crumbFoldOf', () => {
  it.each([1, 2, 3, 4, 5])('shows every crumb of a %i crumb trail', (count) => {
    const fold = crumbFoldOf({ count });

    expect(fold.folded).toEqual([]);
    expect(fold.shown).toHaveLength(count);
  });

  it('keeps the first crumb and the last two of six crumbs and folds the middle', () => {
    expect(crumbFoldOf({ count: 6 })).toEqual({ shown: [0, 4, 5], folded: [1, 2, 3] });
  });

  it('folds every middle crumb of a deep trail into one place', () => {
    expect(crumbFoldOf({ count: 9 })).toEqual({ shown: [0, 7, 8], folded: [1, 2, 3, 4, 5, 6] });
  });
});
