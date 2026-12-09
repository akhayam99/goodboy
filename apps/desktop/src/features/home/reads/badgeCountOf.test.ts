import { describe, expect, it } from 'vitest';
import { badgeCountOf } from './badgeCountOf';

describe('badgeCountOf', () => {
  it('returns the one count for M and L, so the badge and the rows agree', () => {
    expect(badgeCountOf({ count: 3, size: 'M', isLoading: false })).toBe(3);
    expect(badgeCountOf({ count: 3, size: 'L', isLoading: false })).toBe(3);
  });

  it('draws no badge at S, where the big number says it', () => {
    expect(badgeCountOf({ count: 3, size: 'S', isLoading: false })).toBe(0);
  });

  it('draws no badge while loading', () => {
    expect(badgeCountOf({ count: 3, size: 'M', isLoading: true })).toBe(0);
  });
});
