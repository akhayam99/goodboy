import { describe, expect, it } from 'vitest';
import { wilsonInterval } from './wilsonInterval';

type Case = readonly [part: number, whole: number, low: number, high: number];

const KNOWN: ReadonlyArray<Case> = [
  [8, 10, 0.4902, 0.9433],
  [18, 20, 0.699, 0.9721],
  [50, 100, 0.4038, 0.5962],
  [0, 10, 0, 0.2775],
  [10, 10, 0.7225, 1],
];

describe('the 95% Wilson interval', () => {
  it.each(KNOWN)('of %i in %i runs from %f to %f', (part, whole, low, high) => {
    const interval = wilsonInterval({ part, whole });

    expect(interval?.low).toBeCloseTo(low, 3);
    expect(interval?.high).toBeCloseTo(high, 3);
    expect(interval?.low).toBeGreaterThanOrEqual(0);
    expect(interval?.high).toBeLessThanOrEqual(1);
  });

  it('has no interval with no cases', () => {
    expect(wilsonInterval({ part: 0, whole: 0 })).toBeNull();
  });
});
