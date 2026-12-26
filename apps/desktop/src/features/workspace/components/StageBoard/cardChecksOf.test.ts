// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { cardChecksOf } from './cardChecksOf';

const THREE_OF_FIVE = { total: 5, passed: 3 };

describe('cardChecksOf', () => {
  it('says nothing when no check is known', () => {
    expect(cardChecksOf({ checks: null, summary: THREE_OF_FIVE, isFailureSaid: false })).toBeNull();
  });

  it.each([
    ['failure', 'failed', 'danger', 'Checks failed'],
    ['pending', 'running', 'info', 'Checks running'],
    ['success', 'passed', 'success', 'Checks passed'],
  ] as const)(
    'gives %s its colour, counted when the runs are read',
    (checks, state, tone, word) => {
      expect(cardChecksOf({ checks, summary: null, isFailureSaid: false })).toEqual({
        state,
        tone,
        words: word,
      });
      expect(cardChecksOf({ checks, summary: THREE_OF_FIVE, isFailureSaid: true })?.words).toBe(
        '3 of 5 checks',
      );
    },
  );

  it('does not repeat a failure the line below already says, unless it can count it', () => {
    expect(cardChecksOf({ checks: 'failure', summary: null, isFailureSaid: true })).toBeNull();
  });
});
