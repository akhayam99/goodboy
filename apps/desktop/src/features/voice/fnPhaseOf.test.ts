// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { fnPhaseOf } from './fnPhaseOf';

describe('fnPhaseOf', () => {
  it('reads the three phases', () => {
    expect(fnPhaseOf({ payload: { phase: 'down' } })).toBe('down');
    expect(fnPhaseOf({ payload: { phase: 'up' } })).toBe('up');
    expect(fnPhaseOf({ payload: { phase: 'broken' } })).toBe('broken');
  });

  it('reads nothing from anything else', () => {
    expect(fnPhaseOf({ payload: null })).toBeNull();
    expect(fnPhaseOf({ payload: 'down' })).toBeNull();
    expect(fnPhaseOf({ payload: {} })).toBeNull();
    expect(fnPhaseOf({ payload: { phase: 'sideways' } })).toBeNull();
  });
});
