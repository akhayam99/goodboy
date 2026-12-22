import { describe, expect, it } from 'vitest';
import { busyWordOf } from './busyWordOf';

describe('busyWordOf', () => {
  it('keeps the word alone before the seconds show', () => {
    expect(busyWordOf({ word: 'Rebasing', seconds: null }).label).toBe('Rebasing');
  });

  it('adds the seconds after the word', () => {
    expect(busyWordOf({ word: 'Pushing', seconds: 4 }).label).toBe('Pushing 4s');
  });

  it('separates the step from the seconds', () => {
    const busy = busyWordOf({ word: 'Rebasing', step: 'Replaying', seconds: 5 });
    expect(busy.detail).toBe('Replaying · 5s');
    expect(busy.label).toBe('Rebasing Replaying · 5s');
  });
});
