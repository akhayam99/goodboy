// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { shellTourStateOf } from './shellTourStateOf';

describe('shellTourStateOf', () => {
  it('owes the card to a copy that last saw an older release', () => {
    expect(shellTourStateOf({ stored: undefined, seenVersion: '0.56.1' })).toBe('due');
    expect(shellTourStateOf({ stored: undefined, seenVersion: '0.54.0' })).toBe('due');
  });

  it('gives a new install no card, and so does a copy that already saw this release', () => {
    expect(shellTourStateOf({ stored: undefined, seenVersion: null })).toBe('seen');
    expect(shellTourStateOf({ stored: undefined, seenVersion: '0.57.0' })).toBe('seen');
    expect(shellTourStateOf({ stored: undefined, seenVersion: '0.58.2' })).toBe('seen');
  });

  it('decides once: a stored answer is never decided again', () => {
    expect(shellTourStateOf({ stored: 'due', seenVersion: '0.56.1' })).toBeNull();
    expect(shellTourStateOf({ stored: 'seen', seenVersion: '0.56.1' })).toBeNull();
  });
});
