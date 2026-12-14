import { describe, expect, it } from 'vitest';
import { availabilityWordOf } from './availabilityWordOf';

describe('availabilityWordOf', () => {
  it('says nothing for a provider that works or was never checked', () => {
    expect(availabilityWordOf({ state: 'available' })).toBeNull();
    expect(availabilityWordOf({ state: 'unknown' })).toBeNull();
    expect(availabilityWordOf({ state: undefined })).toBeNull();
  });

  it('gives each unavailable state one word and a tone', () => {
    expect(availabilityWordOf({ state: 'signed-out' })).toEqual({
      word: 'Signed out',
      tone: 'danger',
    });
    expect(availabilityWordOf({ state: 'quota' })).toEqual({
      word: 'Out of quota',
      tone: 'warning',
    });
    expect(availabilityWordOf({ state: 'rate-limited' })?.word).toBe('Rate limited');
    expect(availabilityWordOf({ state: 'down' })?.word).toBe('Not reachable');
  });
});
