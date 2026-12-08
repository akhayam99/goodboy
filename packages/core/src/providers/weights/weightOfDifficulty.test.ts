import { describe, expect, it } from 'vitest';
import { weightOfDifficulty } from './weightOfDifficulty';

describe('weightOfDifficulty', () => {
  it('keeps the three words of the difficulty as the three weights', () => {
    expect(weightOfDifficulty({ difficulty: 'light' })).toBe('light');
    expect(weightOfDifficulty({ difficulty: 'standard' })).toBe('standard');
    expect(weightOfDifficulty({ difficulty: 'heavy' })).toBe('heavy');
  });

  it('gives no weight when the difficulty is unknown or missing', () => {
    expect(weightOfDifficulty({ difficulty: 'unknown' })).toBeNull();
    expect(weightOfDifficulty({ difficulty: null })).toBeNull();
    expect(weightOfDifficulty({ difficulty: undefined })).toBeNull();
  });
});
