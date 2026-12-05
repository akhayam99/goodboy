import { describe, expect, it } from 'vitest';
import { asEffortLevel } from './asEffortLevel';

describe('asEffortLevel', () => {
  it('accepts a valid effort level', () => {
    expect(asEffortLevel({ value: 'high' })).toBe('high');
  });

  it('rejects an unknown value', () => {
    expect(asEffortLevel({ value: 'bogus' })).toBeNull();
  });

  it('rejects null and empty input', () => {
    expect(asEffortLevel({ value: null })).toBeNull();
    expect(asEffortLevel({ value: '' })).toBeNull();
  });
});
