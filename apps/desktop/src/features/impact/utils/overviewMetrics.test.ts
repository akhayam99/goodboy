// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { impactDelta } from './impactDelta';

describe('impactDelta', () => {
  it('names the change in words, relative for counts', () => {
    expect(impactDelta({ current: 18, previous: 16, unit: 'count' })).toEqual({
      direction: 'up',
      label: 'up 13%',
      isBetter: true,
    });
  });

  it('treats a longer median as worse when lower is better', () => {
    expect(impactDelta({ current: 2, previous: 3, unit: 'hours', isLowerBetter: true })).toEqual({
      direction: 'down',
      label: 'down 1.0h',
      isBetter: true,
    });
  });

  it('has nothing to compare against for all time', () => {
    expect(impactDelta({ current: 4, previous: null, unit: 'points' })).toBeNull();
  });
});
