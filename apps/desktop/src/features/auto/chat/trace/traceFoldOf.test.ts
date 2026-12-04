// @vitest-environment node
import type { AutoDelegation } from '@goodboy/db';
import { describe, expect, it } from 'vitest';
import { aView } from '../../testing/autoViewFixtures';
import { aStep } from '../../testing/traceFixtures';
import { traceFoldOf } from './traceFoldOf';
import { traceItemsOf } from './traceItemsOf';
import { traceModelOf } from './traceModelOf';
import type { TraceRow } from './traceFoldTypes';

type Params = {
  readonly delegations: ReadonlyArray<AutoDelegation>;
  readonly openFolds?: ReadonlySet<string>;
};

const rowsOf = ({ delegations, openFolds = new Set() }: Params): ReadonlyArray<TraceRow> => {
  const trace = traceModelOf({ view: aView({ delegations }) });
  if (trace === null) {
    throw new Error('no trace');
  }
  return traceFoldOf({ items: traceItemsOf({ nodes: trace.nodes }), openFolds });
};

type ShownParams = {
  readonly rows: ReadonlyArray<TraceRow>;
};

const shownOf = ({ rows }: ShownParams): ReadonlyArray<string> =>
  rows.map((row) => {
    if (row.kind === 'fold') {
      return `fold:${row.label}`;
    }
    if (row.item.kind === 'node') {
      return `node:${row.item.node.step.label}`;
    }
    return `${row.item.kind}:${row.item.kind === 'handoff' ? row.item.to : row.item.text}`;
  });

type ChainParams = {
  readonly count: number;
  readonly running: number;
};

const chainOf = ({ count, running }: ChainParams) =>
  Array.from({ length: count }, (_, index) => {
    const step = index + 1;
    const state = step === running ? 'running' : step < running ? 'settled' : 'accepted';
    return aStep({
      key: `s${step}`,
      step: String(step),
      at: step * 1_000,
      state,
      said: `said ${step}`,
    });
  });

describe('traceFoldOf', () => {
  it('keeps three agents open, handoff lines included', () => {
    const rows = rowsOf({ delegations: chainOf({ count: 3, running: 2 }) });

    expect(shownOf({ rows })).toEqual(['node:1', 'handoff:2', 'node:2', 'node:3']);
  });

  it('keeps five agents open and folds from six', () => {
    expect(
      shownOf({ rows: rowsOf({ delegations: chainOf({ count: 5, running: 5 }) }) }).some((line) =>
        line.startsWith('fold'),
      ),
    ).toBe(false);
    expect(
      shownOf({ rows: rowsOf({ delegations: chainOf({ count: 6, running: 6 }) }) }).some((line) =>
        line.startsWith('fold'),
      ),
    ).toBe(true);
  });

  it('folds done steps of 15 agents, keeps the last handoff, the running ones and the next waiting', () => {
    const delegations = [
      ...Array.from({ length: 6 }, (_, index) =>
        aStep({
          key: `d${index}`,
          step: String(index + 1),
          at: (index + 1) * 1_000,
          notes: [`note ${index + 1}`],
        }),
      ),
      aStep({ key: 'r1', step: '7a', at: 7_000, state: 'running' }),
      aStep({ key: 'r2', step: '7b', at: 7_001, state: 'running' }),
      aStep({ key: 'w8', step: '8', at: 8_000, state: 'accepted' }),
      aStep({ key: 'w9', step: '9', at: 9_000, state: 'accepted' }),
      aStep({ key: 'w10', step: '10', at: 10_000, state: 'accepted' }),
    ];

    const rows = rowsOf({ delegations });

    expect(shownOf({ rows })).toEqual([
      'fold:Steps 1 to 6 done · 6 agents',
      'handoff:7a, 7b',
      'node:7a',
      'node:7b',
      'node:8',
      'fold:2 more waiting: 9 work for w9, 10 work for w10',
    ]);
  });

  it('holds a not ok open until the fix after it is done, then folds it with the fix named', () => {
    const base = [
      aStep({ key: 'a', step: '1', at: 1_000 }),
      aStep({ key: 'b', step: '2', at: 2_000 }),
      aStep({ key: 'c', step: '3', at: 3_000 }),
      aStep({ key: 'd', step: '4', at: 4_000 }),
      aStep({ key: 'e', step: '5', at: 5_000 }),
      aStep({ key: 'n', step: '6', at: 6_000, verdict: 'not_ok', needs: 'a fix' }),
    ];
    const fixing = [...base, aStep({ key: 'f', step: '6b', at: 7_000, state: 'running' })];
    const fixed = [...base, aStep({ key: 'f', step: '6b', at: 7_000 })];

    const open = shownOf({ rows: rowsOf({ delegations: fixing }) });
    const done = shownOf({ rows: rowsOf({ delegations: fixed }) });

    expect(open).toContain('node:6');
    expect(open).toContain('node:6b');
    expect(done).toEqual(['fold:All 6 steps · 7 agents · 1 not ok, fixed in 6b']);
  });

  it('opens and folds a row again, and the whole done block is one row', () => {
    const delegations = chainOf({ count: 8, running: 9 });

    const closed = rowsOf({ delegations });
    const key = closed[0]?.kind === 'fold' ? closed[0].key : '';
    const open = rowsOf({ delegations, openFolds: new Set([key]) });

    expect(shownOf({ rows: closed })).toEqual(['fold:All 8 steps · 8 agents']);
    expect(open.length).toBe(8 + 7 + 1);
    expect(open[open.length - 1]).toMatchObject({ kind: 'fold', isOpen: true });
  });

  it('keeps a plan change as one Lead line beside the folded steps', () => {
    const delegations = [
      ...Array.from({ length: 6 }, (_, index) =>
        aStep({
          key: `d${index}`,
          step: String(index + 1),
          at: (index + 1) * 1_000,
          planChange: index === 4 ? 'Plan v2 at step 5: added 5b.' : undefined,
        }),
      ),
      aStep({ key: 'r', step: '7', at: 7_000, state: 'running' }),
    ];

    expect(shownOf({ rows: rowsOf({ delegations }) })).toContain(
      'lead:Plan v2 at step 5: added 5b.',
    );
  });

  it('folds 40 agents to a few rows', () => {
    const delegations = [
      ...Array.from({ length: 36 }, (_, index) =>
        aStep({ key: `d${index}`, step: String(index + 1), at: (index + 1) * 1_000 }),
      ),
      aStep({ key: 'r1', step: '37', at: 37_000, state: 'running' }),
      aStep({ key: 'r2', step: '37b', at: 37_001, state: 'running' }),
      aStep({ key: 'w', step: '38', at: 38_000, state: 'accepted' }),
      aStep({ key: 'w2', step: '39', at: 39_000, state: 'accepted' }),
    ];

    const rows = rowsOf({ delegations });

    expect(rows.length).toBeLessThanOrEqual(7);
    expect(shownOf({ rows })[0]).toBe('fold:Steps 1 to 36 done · 36 agents');
  });
});
