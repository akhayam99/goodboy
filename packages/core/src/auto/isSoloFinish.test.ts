import { describe, expect, it } from 'vitest';
import { isSoloFinish, type SoloDelegation } from './isSoloFinish';
import { writerResultOf } from './testing/writerResultOf';

const delegation = (over: Partial<SoloDelegation> = {}): SoloDelegation => ({
  id: 'd1',
  batchId: 'b1',
  retryOf: null,
  state: 'settled',
  createdAt: 2_000,
  settledAt: 3_000,
  generation: 1,
  role: 'implementer',
  outcome: 'completed',
  request: {},
  result: writerResultOf(),
  ...over,
});

type VerdictParams = {
  readonly verdict: string;
};

const declaredResult = ({ verdict }: VerdictParams) => {
  const base = writerResultOf();
  return {
    ...base,
    declared: { ...base.declared, envelope: { verdict, said: 'done', needs: '', notes: [] } },
  };
};

describe('a solo finish', () => {
  it('holds for the one small writer of the generation that completed', () => {
    expect(isSoloFinish({ delegations: [delegation()], generation: 1, userAt: 1_500 })).toBe(true);
  });

  it('reads the outcome the attempt reported before the delegation settles', () => {
    const open = delegation({ outcome: null });

    expect(isSoloFinish({ delegations: [open], generation: 1, userAt: 1_500 })).toBe(false);
    expect(
      isSoloFinish({ delegations: [open], generation: 1, outcome: 'completed', userAt: 1_500 }),
    ).toBe(true);
  });

  it('never holds when the writer completed but declared not ok or blocked', () => {
    for (const verdict of ['not_ok', 'blocked']) {
      const result = declaredResult({ verdict });

      expect(
        isSoloFinish({ delegations: [delegation({ result })], generation: 1, userAt: 1_500 }),
      ).toBe(false);
      expect(
        isSoloFinish({
          delegations: [delegation({ outcome: null })],
          generation: 1,
          outcome: 'completed',
          result,
          userAt: 1_500,
        }),
      ).toBe(false);
    }
    expect(
      isSoloFinish({
        delegations: [delegation({ result: declaredResult({ verdict: 'ok' }) })],
        generation: 1,
        userAt: 1_500,
      }),
    ).toBe(true);
  });

  it('never holds when the work failed, was blocked or was stopped', () => {
    for (const outcome of ['failed', 'blocked', 'stopped', 'timed_out']) {
      expect(
        isSoloFinish({ delegations: [delegation({ outcome })], generation: 1, userAt: 1_500 }),
      ).toBe(false);
    }
  });

  it('never holds without a measured small diff, with a publish, or for a reading role', () => {
    const wide = writerResultOf({ paths: ['a.ts', 'b.ts', 'c.ts'], lines: 6 });
    const long = writerResultOf({ lines: 31 });

    expect(
      isSoloFinish({ delegations: [delegation({ result: null })], generation: 1, userAt: 1_500 }),
    ).toBe(false);
    expect(
      isSoloFinish({ delegations: [delegation({ result: wide })], generation: 1, userAt: 1_500 }),
    ).toBe(false);
    expect(
      isSoloFinish({ delegations: [delegation({ result: long })], generation: 1, userAt: 1_500 }),
    ).toBe(false);
    expect(
      isSoloFinish({
        delegations: [delegation({ request: { publish: { mode: 'push' } } })],
        generation: 1,
        userAt: 1_500,
      }),
    ).toBe(false);
    for (const role of ['implementer', 'docs', 'tester', 'ci-fixer']) {
      expect(
        isSoloFinish({ delegations: [delegation({ role })], generation: 1, userAt: 1_500 }),
      ).toBe(true);
    }
    for (const role of ['scout', 'planner', 'reviewer', 'investigator', 'scribe']) {
      expect(
        isSoloFinish({ delegations: [delegation({ role })], generation: 1, userAt: 1_500 }),
      ).toBe(false);
    }
  });

  it('measures the result the attempt reported before the delegation settles', () => {
    const open = delegation({ outcome: null, result: undefined });

    expect(
      isSoloFinish({ delegations: [open], generation: 1, outcome: 'completed', userAt: 1_500 }),
    ).toBe(false);
    expect(
      isSoloFinish({
        delegations: [open],
        generation: 1,
        outcome: 'completed',
        result: writerResultOf(),
        userAt: 1_500,
      }),
    ).toBe(true);
    expect(
      isSoloFinish({
        delegations: [open],
        generation: 1,
        outcome: 'completed',
        result: writerResultOf({ lines: 40 }),
        userAt: 1_500,
      }),
    ).toBe(false);
  });

  it('never holds while a second agent runs or shares the batch', () => {
    const running = delegation({ id: 'd2', batchId: 'b2', state: 'running', outcome: null });
    const sibling = delegation({ id: 'd2', batchId: 'b1' });

    expect(
      isSoloFinish({ delegations: [delegation(), running], generation: 1, userAt: 1_500 }),
    ).toBe(false);
    expect(
      isSoloFinish({ delegations: [sibling, delegation()], generation: 1, userAt: 1_500 }),
    ).toBe(false);
  });

  it('holds for a later lone light writer after an earlier agent settled', () => {
    const earlier = delegation({
      id: 'd0',
      batchId: 'b0',
      request: {},
      createdAt: 1_000,
      settledAt: 1_500,
    });
    const later = delegation({ id: 'd1', batchId: 'b1' });

    expect(isSoloFinish({ delegations: [earlier, later], generation: 1, userAt: 1_500 })).toBe(
      true,
    );
  });

  it('counts a continued agent as the same one', () => {
    const first = delegation({ id: 'd1', outcome: 'failed' });
    const again = delegation({ id: 'd2', batchId: 'b2', retryOf: 'd1', request: {} });

    expect(isSoloFinish({ delegations: [first, again], generation: 1, userAt: 1_500 })).toBe(true);
    expect(
      isSoloFinish({
        delegations: [first, { ...again, outcome: 'failed' }],
        generation: 1,
        userAt: 1_500,
      }),
    ).toBe(false);
  });

  it('counts only the generation asked for', () => {
    const older = delegation({ generation: 1, result: writerResultOf({ lines: 40 }) });
    const current = delegation({ id: 'd2', batchId: 'b2', generation: 2 });

    expect(isSoloFinish({ delegations: [older, current], generation: 2, userAt: 1_500 })).toBe(
      true,
    );
    expect(isSoloFinish({ delegations: [older, current], generation: 1, userAt: 1_500 })).toBe(
      false,
    );
  });
});
