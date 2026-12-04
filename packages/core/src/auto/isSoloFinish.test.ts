import { describe, expect, it } from 'vitest';
import { isSoloFinish, type SoloDelegation } from './isSoloFinish';

const delegation = (over: Partial<SoloDelegation> = {}): SoloDelegation => ({
  generation: 1,
  role: 'implementer',
  outcome: 'completed',
  request: { difficulty: 'light' },
  ...over,
});

describe('a solo finish', () => {
  it('holds for the one light writer of the generation that completed', () => {
    expect(isSoloFinish({ delegations: [delegation()], generation: 1 })).toBe(true);
  });

  it('reads the outcome the attempt reported before the delegation settles', () => {
    const open = delegation({ outcome: null });

    expect(isSoloFinish({ delegations: [open], generation: 1 })).toBe(false);
    expect(isSoloFinish({ delegations: [open], generation: 1, outcome: 'completed' })).toBe(true);
  });

  it('never holds when the work failed, was blocked or was stopped', () => {
    for (const outcome of ['failed', 'blocked', 'stopped', 'timed_out']) {
      expect(isSoloFinish({ delegations: [delegation({ outcome })], generation: 1 })).toBe(false);
    }
  });

  it('never holds without a light difficulty, with a publish, or for a reading role', () => {
    expect(isSoloFinish({ delegations: [delegation({ request: {} })], generation: 1 })).toBe(false);
    expect(
      isSoloFinish({
        delegations: [delegation({ request: { difficulty: 'standard' } })],
        generation: 1,
      }),
    ).toBe(false);
    expect(
      isSoloFinish({
        delegations: [delegation({ request: { difficulty: 'light', publish: { mode: 'push' } } })],
        generation: 1,
      }),
    ).toBe(false);
    for (const role of ['docs', 'tester', 'ci-fixer']) {
      expect(isSoloFinish({ delegations: [delegation({ role })], generation: 1 })).toBe(true);
    }
    for (const role of ['scout', 'planner', 'reviewer', 'investigator', 'scribe']) {
      expect(isSoloFinish({ delegations: [delegation({ role })], generation: 1 })).toBe(false);
    }
  });

  it('never holds once a second agent exists in the generation, a retry included', () => {
    expect(isSoloFinish({ delegations: [delegation(), delegation()], generation: 1 })).toBe(false);
  });

  it('counts only the generation asked for', () => {
    const older = delegation({ generation: 1, request: {} });
    const current = delegation({ generation: 2 });

    expect(isSoloFinish({ delegations: [older, current], generation: 2 })).toBe(true);
    expect(isSoloFinish({ delegations: [older, current], generation: 1 })).toBe(false);
  });
});
