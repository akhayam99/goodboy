import { describe, expect, it } from 'vitest';
import { harmlessTaskTextOf } from './harmlessTaskTextOf';

const SIZE = 1_000_000;

describe('harmlessTaskTextOf on hostile text', () => {
  it.each(['@', '&#64;', '&#0000', '/', ' /', '\n        /'])('finishes on %j', (unit) => {
    const text = unit.repeat(Math.ceil(SIZE / unit.length));
    const startedAt = performance.now();

    harmlessTaskTextOf({ text });

    expect(performance.now() - startedAt).toBeLessThan(2000);
  });
});
