// @vitest-environment node
import type { AutoDelegation } from '@goodboy/db';
import { describe, expect, it } from 'vitest';
import { aView } from '../../testing/autoViewFixtures';
import { aLeadPlanRow, aStep } from '../../testing/traceFixtures';
import { traceFoldOf } from './traceFoldOf';
import type { TraceRow } from './traceFoldTypes';
import { traceItemsOf } from './traceItemsOf';
import { traceSegmentsOf } from './traceSegmentsOf';

type RowsParams = {
  readonly delegations: ReadonlyArray<AutoDelegation>;
  readonly openFolds?: ReadonlySet<string>;
  readonly isFinished?: boolean;
  readonly planSteps?: ReadonlyArray<Readonly<{ id: string; title: string }>>;
};

type ShownParams = {
  readonly rows: ReadonlyArray<TraceRow>;
};

type PlanStepParams = Parameters<typeof aStep>[0];

type ChainParams = {
  readonly count: number;
  readonly running: number;
};

const rowsOf = ({
  delegations,
  openFolds = new Set(),
  isFinished = false,
  planSteps,
}: RowsParams): ReadonlyArray<TraceRow> => {
  const segment = traceSegmentsOf({
    view: aView({
      delegations,
      artifacts: planSteps === undefined ? [] : [aLeadPlanRow({ revision: 2, steps: planSteps })],
    }),
  })[0];
  if (segment === undefined) {
    throw new Error('no trace');
  }
  return traceFoldOf({
    items: traceItemsOf({ nodes: segment.model.nodes }),
    openFolds,
    isFinished,
  });
};

const shownOf = ({ rows }: ShownParams): ReadonlyArray<string> =>
  rows.map((row) => {
    if (row.kind === 'fold') {
      return `fold:${row.label}`;
    }
    if (row.item.kind === 'node') {
      return `node:${row.item.node.step.label}`;
    }
    return `lead:${row.item.text}`;
  });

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

const hasFold = ({ rows }: ShownParams): boolean =>
  shownOf({ rows }).some((l) => l.startsWith('fold'));

describe('traceFoldOf', () => {
  it('keeps three agents open, each with what it received', () => {
    const rows = rowsOf({ delegations: chainOf({ count: 3, running: 2 }) });

    expect(shownOf({ rows })).toEqual(['node:1', 'node:2', 'node:3']);
    expect(
      rows.flatMap((row) =>
        row.kind === 'item' && row.item.kind === 'node' ? [row.item.incoming] : [],
      ),
    ).toEqual([null, { from: '1', text: 'said 1' }, null]);
  });

  it('keeps five agents open and folds from six', () => {
    expect(hasFold({ rows: rowsOf({ delegations: chainOf({ count: 5, running: 5 }) }) })).toBe(
      false,
    );
    expect(hasFold({ rows: rowsOf({ delegations: chainOf({ count: 6, running: 6 }) }) })).toBe(
      true,
    );
  });

  it('replays the 15 agent plan: folds 1 to 6, keeps the change line, 7a, 7b, 8 and folds the rest', () => {
    const d = ({ key, step, at, ...extra }: PlanStepParams) =>
      aStep({ key, step, at, planRevision: 2, ...extra });
    const delegations = [
      d({ key: '1a', step: '1a', at: 1_000, notes: ['three entry points'] }),
      d({ key: '1b', step: '1b', at: 1_001 }),
      d({ key: '1c', step: '1c', at: 1_002 }),
      d({ key: '2', step: '2', at: 2_000 }),
      d({ key: '3', step: '3', at: 3_000 }),
      d({ key: '4', step: '4', at: 4_000 }),
      d({ key: '5', step: '5', at: 5_000 }),
      d({ key: '6', step: '6', at: 6_000, verdict: 'not_ok', needs: 'a fix' }),
      d({
        key: '6b',
        step: '6b',
        at: 7_000,
        planChange: 'Plan v2: added 6b and 6c',
        notes: ['billing and sends read paused'],
      }),
      d({ key: '6c', step: '6c', at: 8_000, planChange: 'Plan v2: added 6b and 6c' }),
      d({ key: '7a', step: '7a', at: 9_000, state: 'running' }),
      d({ key: '7b', step: '7b', at: 9_001, state: 'running' }),
    ];
    const planSteps = [
      '1a',
      '1b',
      '1c',
      '2',
      '3',
      '4',
      '5',
      '6',
      '6b',
      '6c',
      '7a',
      '7b',
      '8',
      '9',
      '10',
    ].map((id) => ({ id, title: `work for ${id}` }));

    const rows = rowsOf({ delegations, planSteps });

    expect(shownOf({ rows })).toEqual([
      'fold:Steps 1 to 6 done · 10 agents · 1 not ok, fixed in 6b',
      'lead:Plan v2: added 6b and 6c',
      'node:7a',
      'node:7b',
      'node:8',
      'fold:2 more waiting: 9 work for 9, 10 work for 10',
    ]);
  });

  it('holds a not ok open until the fix after it is done, and a finished run is one row', () => {
    const base = [
      ...Array.from({ length: 5 }, (_, i) =>
        aStep({ key: `d${i}`, step: String(i + 1), at: (i + 1) * 1_000 }),
      ),
      aStep({ key: 'n', step: '6', at: 6_000, verdict: 'not_ok', needs: 'a fix' }),
    ];
    const fixing = [...base, aStep({ key: 'f', step: '6b', at: 7_000, state: 'running' })];
    const fixed = [...base, aStep({ key: 'f', step: '6b', at: 7_000 })];

    const open = shownOf({ rows: rowsOf({ delegations: fixing }) });
    const unfinished = shownOf({ rows: rowsOf({ delegations: fixed }) });
    const finished = shownOf({ rows: rowsOf({ delegations: fixed, isFinished: true }) });

    expect(open).toContain('node:6');
    expect(open).toContain('node:6b');
    expect(unfinished.join('|')).not.toContain('All ');
    expect(finished).toEqual(['fold:All 6 steps · 7 agents · 1 not ok, fixed in 6b']);
  });

  it('does not fold the whole block between steps while the run is not finished', () => {
    const rows = rowsOf({ delegations: chainOf({ count: 8, running: 9 }) });

    expect(shownOf({ rows }).join('|')).not.toContain('All ');
  });

  it('opens a row in place, plan change line included, and the whole done block is one row', () => {
    const delegations = chainOf({ count: 8, running: 9 });

    const closed = rowsOf({ delegations, isFinished: true });
    const key = closed[0]?.kind === 'fold' ? closed[0].key : '';
    const open = rowsOf({ delegations, isFinished: true, openFolds: new Set([key]) });

    expect(shownOf({ rows: closed })).toEqual(['fold:All 8 steps · 8 agents']);
    expect(open.length).toBe(8 + 1);
    expect(open[open.length - 1]).toMatchObject({ kind: 'fold', isOpen: true });
  });

  it('folds 40 agents to a few rows', () => {
    const delegations = [
      ...Array.from({ length: 36 }, (_, i) =>
        aStep({ key: `d${i}`, step: String(i + 1), at: (i + 1) * 1_000 }),
      ),
      aStep({ key: 'r1', step: '37', at: 37_000, state: 'running' }),
      aStep({ key: 'r2', step: '37b', at: 37_001, state: 'running' }),
      aStep({ key: 'w', step: '38', at: 38_000, state: 'accepted' }),
      aStep({ key: 'w2', step: '39', at: 39_000, state: 'accepted' }),
    ];

    expect(shownOf({ rows: rowsOf({ delegations }) })).toEqual([
      'fold:Steps 1 to 36 done · 36 agents',
      'node:37',
      'node:37b',
      'node:38',
      'fold:1 more waiting: 39 work for w2',
    ]);
  });

  it('shows a plan waiting for approval as one line per step with no fold', () => {
    const planSteps = Array.from({ length: 10 }, (_, i) => ({
      id: String(i + 1),
      title: `work ${i + 1}`,
    }));

    const rows = rowsOf({ delegations: [], planSteps });

    expect(shownOf({ rows }).length).toBe(10);
    expect(hasFold({ rows })).toBe(false);
  });

  it('draws the plan change line once when a done fold is opened', () => {
    const delegations = Array.from({ length: 7 }, (_, i) =>
      aStep({
        key: `d${i}`,
        step: String(i + 1),
        at: (i + 1) * 1_000,
        planRevision: 2,
        ...(i === 5 ? { planChange: 'Plan v2: added 6b' } : {}),
      }),
    );
    const planSteps = delegations.map((_, i) => ({ id: String(i + 1), title: `work ${i + 1}` }));

    const closed = rowsOf({ delegations, planSteps });
    const key = closed[0]?.kind === 'fold' ? closed[0].key : '';
    const open = rowsOf({ delegations, planSteps, openFolds: new Set([key]) });
    const keys = open.map((row) => (row.kind === 'fold' ? row.key : row.item.key));

    expect(shownOf({ rows: open }).filter((line) => line.startsWith('lead:')).length).toBe(1);
    expect(new Set(keys).size).toBe(keys.length);
  });
});
