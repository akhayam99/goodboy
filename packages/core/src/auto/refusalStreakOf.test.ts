import { describe, expect, it } from 'vitest';
import { refusalStreakOf, type StreakRow } from './refusalStreakOf';

type RefusalParams = {
  readonly runId: string;
  readonly code: string;
};

const refusal = ({ runId, code }: RefusalParams): StreakRow => ({
  kind: 'refusal',
  generation: 1,
  payload: { kind: 'refusal', runId, action: 'delegate', code, text: 'x' },
});

type UserParams = {
  readonly origin?: string;
};

const user = ({ origin }: UserParams): StreakRow => ({
  kind: 'user',
  generation: 1,
  payload: { kind: 'user', text: 'go', facts: {}, ...(origin === undefined ? {} : { origin }) },
});

describe('refusalStreakOf', () => {
  it('counts one refused turn as not broken', () => {
    const streak = refusalStreakOf({
      rows: [refusal({ runId: 'a', code: 'spec_invalid' })],
      generation: 1,
    });
    expect(streak.isBroken).toBe(false);
    expect(streak.turnCount).toBe(1);
  });

  it('breaks on two refused turns with different codes', () => {
    const streak = refusalStreakOf({
      rows: [
        refusal({ runId: 'a', code: 'spec_invalid' }),
        refusal({ runId: 'b', code: 'retry_unavailable' }),
      ],
      generation: 1,
    });
    expect(streak.isBroken).toBe(true);
    expect(streak.refusals).toHaveLength(2);
  });

  it('counts two blocks of one turn as one refusal', () => {
    const streak = refusalStreakOf({
      rows: [
        refusal({ runId: 'a', code: 'spec_invalid' }),
        refusal({ runId: 'a', code: 'role_unknown' }),
      ],
      generation: 1,
    });
    expect(streak.isBroken).toBe(false);
  });

  it('ignores repair notes', () => {
    const streak = refusalStreakOf({
      rows: [refusal({ runId: 'a', code: 'noted' }), refusal({ runId: 'b', code: 'spec_invalid' })],
      generation: 1,
    });
    expect(streak.turnCount).toBe(1);
  });

  it('resets on an owner message and a system retry, not on a permission answer', () => {
    const rows = [
      refusal({ runId: 'a', code: 'spec_invalid' }),
      user({ origin: 'permission' }),
      refusal({ runId: 'b', code: 'spec_invalid' }),
    ];
    expect(refusalStreakOf({ rows, generation: 1 }).isBroken).toBe(true);
    expect(refusalStreakOf({ rows: [...rows, user({})], generation: 1 }).turnCount).toBe(0);
    expect(
      refusalStreakOf({ rows: [...rows, user({ origin: 'system' })], generation: 1 }).turnCount,
    ).toBe(0);
  });

  it('resets when an agent returned', () => {
    const streak = refusalStreakOf({
      rows: [
        refusal({ runId: 'a', code: 'spec_invalid' }),
        { kind: 'results', generation: 1, payload: {} },
        refusal({ runId: 'b', code: 'spec_invalid' }),
      ],
      generation: 1,
    });
    expect(streak.turnCount).toBe(1);
  });

  it('keeps a refusal when the repeat results row that follows it carries no new progress', () => {
    const streak = refusalStreakOf({
      rows: [
        refusal({ runId: 'a', code: 'spec_invalid' }),
        { kind: 'results', generation: 1, payload: {} },
        refusal({ runId: 'b', code: 'spec_invalid' }),
        { kind: 'results', generation: 1, payload: { kind: 'results', isRepeat: true } },
      ],
      generation: 1,
    });
    expect(streak.turnCount).toBe(1);
    expect(streak.isBroken).toBe(false);
    const second = refusalStreakOf({
      rows: [
        { kind: 'results', generation: 1, payload: {} },
        refusal({ runId: 'a', code: 'spec_invalid' }),
        { kind: 'results', generation: 1, payload: { kind: 'results', isRepeat: true } },
        refusal({ runId: 'b', code: 'spec_invalid' }),
        { kind: 'results', generation: 1, payload: { kind: 'results', isRepeat: true } },
      ],
      generation: 1,
    });
    expect(second.turnCount).toBe(2);
    expect(second.isBroken).toBe(true);
  });

  it('never counts a refusal of a block that also started children', () => {
    const partial: StreakRow = {
      kind: 'refusal',
      generation: 1,
      payload: {
        kind: 'refusal',
        runId: 'a',
        action: 'delegate',
        code: 'mount_unknown',
        text: 'child 2',
        isPartial: true,
      },
    };
    const streak = refusalStreakOf({
      rows: [partial, refusal({ runId: 'b', code: 'spec_invalid' })],
      generation: 1,
    });
    expect(streak.turnCount).toBe(1);
    expect(streak.isBroken).toBe(false);
  });

  it('starts over after a refusal the user retried', () => {
    const acknowledged: StreakRow = {
      kind: 'refusal',
      generation: 1,
      payload: {
        kind: 'refusal',
        runId: 'b',
        action: 'delegate',
        code: 'spec_invalid',
        text: 'x',
        isAcknowledged: true,
      },
    };
    const streak = refusalStreakOf({
      rows: [
        refusal({ runId: 'a', code: 'spec_invalid' }),
        acknowledged,
        refusal({ runId: 'c', code: 'role_unknown' }),
      ],
      generation: 1,
    });
    expect(streak.turnCount).toBe(1);
  });
});
