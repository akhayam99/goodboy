import { describe, expect, it } from 'vitest';
import { floorRefusalsOf, isSecondNotOk, runMoveOf, type MoveDelegation } from './runMoveOf';
import { writerResultOf } from './testing/writerResultOf';

const row = (over: Partial<MoveDelegation> = {}): MoveDelegation => ({
  id: 'd1',
  batchId: 'b1',
  retryOf: null,
  state: 'settled',
  createdAt: 2_000,
  settledAt: 3_000,
  generation: 1,
  role: 'implementer',
  outcome: null,
  request: { difficulty: 'light' },
  ...over,
});

const small = (over: Partial<MoveDelegation> = {}): MoveDelegation =>
  row({ request: {}, result: writerResultOf(), ...over });

const child = (over: Partial<Parameters<typeof floorRefusalsOf>[0]['children'][number]> = {}) => ({
  role: 'implementer',
  difficulty: 'light',
  isPublishing: false,
  isRetry: false,
  ...over,
});

describe('the move of a run', () => {
  it('answers when no agent was started in the generation', () => {
    expect(runMoveOf({ delegations: [], generation: 1, userAt: 1_500 })).toBe('answer');
    expect(runMoveOf({ delegations: [row({ generation: 1 })], generation: 2, userAt: 1_500 })).toBe(
      'answer',
    );
  });

  it('is solo for a lone writer whose measured diff is small, with no weight word', () => {
    expect(runMoveOf({ delegations: [small()], generation: 1, userAt: 1_500 })).toBe('solo');
    expect(
      runMoveOf({
        delegations: [small({ request: { difficulty: 'heavy' } })],
        generation: 1,
        userAt: 1_500,
      }),
    ).toBe('solo');
  });

  it('is one for a writer with a diff past the bound, no measure, a publish or a reading role', () => {
    const wide = writerResultOf({ paths: ['a.ts', 'b.ts', 'c.ts'], lines: 6 });
    const long = writerResultOf({ lines: 31 });
    const publish = { publish: { mode: 'push' } };

    expect(
      runMoveOf({ delegations: [small({ result: wide })], generation: 1, userAt: 1_500 }),
    ).toBe('one');
    expect(
      runMoveOf({ delegations: [small({ result: long })], generation: 1, userAt: 1_500 }),
    ).toBe('one');
    expect(runMoveOf({ delegations: [row()], generation: 1, userAt: 1_500 })).toBe('one');
    expect(
      runMoveOf({ delegations: [small({ request: publish })], generation: 1, userAt: 1_500 }),
    ).toBe('one');
    expect(
      runMoveOf({ delegations: [small({ role: 'scout' })], generation: 1, userAt: 1_500 }),
    ).toBe('one');
  });

  it('is several while another agent is open or in the same batch', () => {
    const open = row({ id: 'd2', batchId: 'b2', state: 'running' });
    const sibling = row({ id: 'd2' });

    expect(runMoveOf({ delegations: [open, small()], generation: 1, userAt: 1_500 })).toBe(
      'several',
    );
    expect(runMoveOf({ delegations: [sibling, small()], generation: 1, userAt: 1_500 })).toBe(
      'several',
    );
  });

  it('is several when an earlier agent settled after the writer started', () => {
    const slow = row({
      id: 'd0',
      batchId: 'b0',
      request: {},
      createdAt: 1_000,
      settledAt: 4_000,
    });

    expect(runMoveOf({ delegations: [slow, small()], generation: 1, userAt: 1_500 })).toBe(
      'several',
    );
  });

  it('is one when the Lead said more follows, in any agent of the chain', () => {
    const more = small({ request: { more: true } });
    const again = small({ id: 'd2', batchId: 'b2', retryOf: 'd1', createdAt: 2_500 });

    expect(runMoveOf({ delegations: [more], generation: 1, userAt: 1_500 })).toBe('one');
    expect(
      runMoveOf({
        delegations: [small({ request: { more: true }, outcome: 'failed' }), again],
        generation: 1,
        userAt: 1_500,
      }),
    ).toBe('one');
    expect(
      runMoveOf({
        delegations: [small({ request: { more: 'true' } })],
        generation: 1,
        userAt: 1_500,
      }),
    ).toBe('solo');
  });

  it('is one when the writer reads a plan step or an artifact', () => {
    const planned = small({ request: { step: '1', planRevision: 2 } });
    const read = small({ request: { artifactIds: ['artifact-1'] } });
    const bare = small({ request: { step: '1', artifactIds: [] } });

    expect(runMoveOf({ delegations: [planned], generation: 1, userAt: 1_500 })).toBe('one');
    expect(runMoveOf({ delegations: [read], generation: 1, userAt: 1_500 })).toBe('one');
    expect(runMoveOf({ delegations: [bare], generation: 1, userAt: 1_500 })).toBe('solo');
  });

  it('is several when another agent was started since the latest user message', () => {
    const finder = row({
      id: 'd0',
      batchId: 'b0',
      role: 'investigator',
      request: {},
      createdAt: 1_600,
      settledAt: 1_900,
    });

    expect(runMoveOf({ delegations: [finder, small()], generation: 1, userAt: 1_500 })).toBe(
      'several',
    );
    expect(runMoveOf({ delegations: [finder, small()], generation: 1, userAt: 1_950 })).toBe(
      'solo',
    );
  });

  it('is one when the user wrote after the writer started', () => {
    expect(runMoveOf({ delegations: [small()], generation: 1, userAt: 2_100 })).toBe('one');
  });

  it('is solo for a later lone small writer and for a continued agent', () => {
    const earlier = row({
      id: 'd0',
      batchId: 'b0',
      role: 'scout',
      request: {},
      createdAt: 1_000,
      settledAt: 1_500,
    });
    const again = small({ id: 'd2', batchId: 'b2', retryOf: 'd1' });

    expect(runMoveOf({ delegations: [earlier, small()], generation: 1, userAt: 1_500 })).toBe(
      'solo',
    );
    expect(
      runMoveOf({
        delegations: [small({ outcome: 'failed' }), again],
        generation: 1,
        userAt: 1_500,
      }),
    ).toBe('solo');
  });
});

describe('the admission floor', () => {
  it('refuses a planner or a reviewer beside a light writer', () => {
    const refused = floorRefusalsOf({
      children: [child(), child({ role: 'planner' }), child({ role: 'reviewer' })],
    });

    expect(refused.map((entry) => entry.slot)).toEqual([1, 2]);
  });

  it('lets a light writer and a scout go together', () => {
    expect(floorRefusalsOf({ children: [child(), child({ role: 'scout' })] })).toEqual([]);
  });

  it('refuses a second planner in one block and keeps the first', () => {
    const refused = floorRefusalsOf({
      children: [
        child({ role: 'planner', difficulty: null }),
        child({ role: 'planner', difficulty: null }),
      ],
    });

    expect(refused.map((entry) => entry.slot)).toEqual([1]);
  });

  it('never judges a retry', () => {
    expect(
      floorRefusalsOf({
        children: [child(), child({ role: 'planner', isRetry: true })],
      }),
    ).toEqual([]);
  });
});

describe('a second not ok', () => {
  it('holds after two not ok returns of a light chain', () => {
    const lineage = [row({ outcome: 'blocked' }), row({ outcome: 'failed', request: {} })];

    expect(isSecondNotOk({ lineage })).toBe(true);
  });

  it('lets a light agent be continued once', () => {
    expect(isSecondNotOk({ lineage: [row({ outcome: 'blocked' })] })).toBe(false);
  });

  it('leaves a heavier chain to the general limit', () => {
    const lineage = [
      row({ outcome: 'blocked', request: {} }),
      row({ outcome: 'blocked', request: {} }),
    ];

    expect(isSecondNotOk({ lineage })).toBe(false);
  });

  it('counts a completed agent that declared not ok', () => {
    const notOk = {
      declared: { envelope: { verdict: 'not_ok', said: 'no', needs: 'a fix', notes: [] } },
    };
    const ok = { declared: { envelope: { verdict: 'ok', said: 'done', needs: '', notes: [] } } };

    expect(
      isSecondNotOk({
        lineage: [
          row({ outcome: 'completed', result: notOk }),
          row({ outcome: 'completed', result: notOk }),
        ],
      }),
    ).toBe(true);
    expect(
      isSecondNotOk({
        lineage: [
          row({ outcome: 'completed', result: notOk }),
          row({ outcome: 'completed', result: ok }),
        ],
      }),
    ).toBe(false);
  });

  it('does not count a stopped agent or a completed one', () => {
    expect(
      isSecondNotOk({ lineage: [row({ outcome: 'stopped' }), row({ outcome: 'completed' })] }),
    ).toBe(false);
  });
});
