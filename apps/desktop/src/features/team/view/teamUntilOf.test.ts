// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { teamTimeOf } from './teamTimeOf';
import { teamUntilOf } from './teamUntilOf';

const now = new Date(2026, 11, 28, 15, 30).getTime();

describe('the times of a row', () => {
  it.each([
    [new Date(2026, 11, 28, 18, 0), 'Today 18:00'],
    [new Date(2026, 11, 29, 9, 0), 'Tomorrow 09:00'],
    [new Date(2026, 11, 31, 9, 0), 'Dec 31 09:00'],
  ])('says when a row comes back', (at, expected) => {
    expect(teamUntilOf({ until: at.getTime(), now })).toBe(expected);
  });

  it.each([
    [new Date(2026, 11, 28, 9, 5), '09:05'],
    [new Date(2026, 11, 27, 9, 5), 'Yesterday 09:05'],
  ])('says when a message was written', (at, expected) => {
    expect(teamTimeOf({ ts: `${at.getTime() / 1000}.000100`, now })).toBe(expected);
  });
});
