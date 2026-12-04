import { describe, expect, it } from 'vitest';
import { floorRefusalsOf, isSecondNotOk, runMoveOf, type MoveDelegation } from './runMoveOf';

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

const child = (over: Partial<Parameters<typeof floorRefusalsOf>[0]['children'][number]> = {}) => ({
  role: 'implementer',
  difficulty: 'light',
  isPublishing: false,
  isRetry: false,
  ...over,
});

describe('the move of a run', () => {
  it('answers when no agent was started in the generation', () => {
    expect(runMoveOf({ delegations: [], generation: 1 })).toBe('answer');
    expect(runMoveOf({ delegations: [row({ generation: 1 })], generation: 2 })).toBe('answer');
  });

  it('is solo only for a lone light writer', () => {
    expect(runMoveOf({ delegations: [row()], generation: 1 })).toBe('solo');
    expect(runMoveOf({ delegations: [row({ request: {} })], generation: 1 })).toBe('one');
    expect(runMoveOf({ delegations: [row({ role: 'scout' })], generation: 1 })).toBe('one');
  });

  it('is several while another agent is open or in the same batch', () => {
    const open = row({ id: 'd2', batchId: 'b2', state: 'running' });
    const sibling = row({ id: 'd2' });

    expect(runMoveOf({ delegations: [open, row()], generation: 1 })).toBe('several');
    expect(runMoveOf({ delegations: [sibling, row()], generation: 1 })).toBe('several');
  });

  it('is several when an earlier agent settled after the light writer started', () => {
    const slow = row({
      id: 'd0',
      batchId: 'b0',
      request: {},
      createdAt: 1_000,
      settledAt: 4_000,
    });

    expect(runMoveOf({ delegations: [slow, row()], generation: 1 })).toBe('several');
  });

  it('is solo for a later lone light writer and for a continued agent', () => {
    const earlier = row({
      id: 'd0',
      batchId: 'b0',
      role: 'scout',
      request: {},
      createdAt: 1_000,
      settledAt: 1_500,
    });
    const again = row({ id: 'd2', batchId: 'b2', retryOf: 'd1', request: {} });

    expect(runMoveOf({ delegations: [earlier, row()], generation: 1 })).toBe('solo');
    expect(runMoveOf({ delegations: [row(), again], generation: 1 })).toBe('solo');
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
