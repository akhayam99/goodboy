import { describe, expect, it } from 'vitest';
import { leaveLineOf } from './leaveLineOf';

const NOW = 1_000_000;

type Overrides = Partial<Parameters<typeof leaveLineOf>[0]>;

const lineOf = (overrides: Overrides) =>
  leaveLineOf({
    pauseCause: null,
    callEnd: null,
    keepGoingUntil: null,
    note: null,
    now: NOW,
    ...overrides,
  });

describe('leaveLineOf', () => {
  it('says nothing for a call that goes on', () => {
    expect(lineOf({})).toBeNull();
    expect(lineOf({ pauseCause: 'me' })).toBeNull();
  });

  it('says I paused and when I stop, from the held end', () => {
    expect(
      lineOf({
        pauseCause: 'left',
        callEnd: { reason: 'left', warnAt: NOW - 30_000, stopAt: NOW + 90_000 },
      }),
    ).toBe("You left the call. I paused, and I'm stopping in 1:30.");
  });

  it('says only that I paused for an app that holds no end', () => {
    expect(lineOf({ pauseCause: 'left' })).toBe('You left the call. I paused.');
    expect(
      lineOf({
        pauseCause: 'left',
        callEnd: { reason: 'over', warnAt: NOW, stopAt: NOW + 60_000 },
      }),
    ).toBe('You left the call. I paused.');
  });

  it('says I resumed for a short while after a rejoin', () => {
    expect(lineOf({ note: { kind: 'rejoined', until: NOW + 1 } })).toBe('You rejoined. I resumed.');
    expect(lineOf({ note: { kind: 'rejoined', until: NOW } })).toBeNull();
  });

  it('says I kept going while the time kept lasts', () => {
    expect(lineOf({ keepGoingUntil: NOW + 1 })).toBe(
      "Kept going. I'll ignore the call for 10 minutes.",
    );
    expect(lineOf({ keepGoingUntil: NOW })).toBeNull();
  });

  it('puts the leave before a rejoin note and a kept time', () => {
    expect(
      lineOf({
        pauseCause: 'left',
        note: { kind: 'rejoined', until: NOW + 1 },
        keepGoingUntil: NOW + 1,
      }),
    ).toBe('You left the call. I paused.');
  });
});
