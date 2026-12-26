// @vitest-environment node
import { describe, expect, it } from 'vitest';
import type { AutoOutboxRow } from '@goodboy/db';
import { askTimesOf } from '../../../../store/slices/auto-view/askTimesOf';
import { aTree, aView } from '../../testing/autoViewFixtures';
import { aLeadPlanRow, aStep, userRowOf } from '../../testing/traceFixtures';
import { traceSegmentsOf } from './traceSegmentsOf';

const IDS = [
  { id: 's1', title: 'a' },
  { id: '1', title: 'Find the entry points' },
  { id: '2', title: 'Add paused' },
  { id: '3', title: 'Bill paused days' },
];

type TimesParams = {
  readonly times: ReadonlyArray<number>;
  readonly rows?: ReadonlyArray<AutoOutboxRow>;
};

const askTimesFrom = ({ times, rows = [] }: TimesParams): ReadonlyArray<number> =>
  askTimesOf({
    tree: aTree({}),
    rows: [...times.map((createdAt, index) => userRowOf({ id: `u${index}`, createdAt })), ...rows],
  });

const SOLO = { task: 'solo' };

describe('traceSegmentsOf', () => {
  it('reads a chain of two stepped agents as one trace named Chain', () => {
    const view = aView({
      delegations: [
        aStep({ key: 'b', step: '2', at: 2_000, state: 'running' }),
        aStep({ key: 'a', step: '1', at: 1_000 }),
      ],
    });

    const [segment] = traceSegmentsOf({ view });

    expect(segment?.model.name).toBe('Chain');
    expect(segment?.model.nodes.map((node) => node.step.label)).toEqual(['1', '2']);
    expect(segment?.model.nodes.map((node) => node.state)).toEqual(['done', 'running']);
  });

  it('keeps one stepless agent a card and draws no trace for it', () => {
    const view = aView({
      delegations: [{ ...aStep({ key: 'a', step: '1' }), request: { task: 'solo' } }],
    });

    expect(traceSegmentsOf({ view })).toEqual([]);
  });

  it('shows planned steps without an agent as waiting and totals the plan', () => {
    const view = aView({
      artifacts: [aLeadPlanRow({ revision: 2, steps: IDS.slice(1) })],
      delegations: [aStep({ key: 'a', step: '1', planRevision: 2 })],
    });

    const [segment] = traceSegmentsOf({ view });

    expect(segment?.model.name).toBe('Plan v2');
    expect(segment?.model.nodes.map((node) => `${node.step.label}:${node.state}`)).toEqual([
      '1:done',
      '2:waiting',
      '3:waiting',
    ]);
    expect(segment?.model.stepNumbers).toEqual([1, 2, 3]);
    expect(segment?.model.nodes[1]?.delegation).toBeNull();
  });

  it('draws a plan with no agent yet', () => {
    const view = aView({ artifacts: [aLeadPlanRow({ revision: 1, steps: IDS.slice(1) })] });

    const [segment] = traceSegmentsOf({ view });

    expect(segment?.model.nodes.every((node) => node.state === 'waiting')).toBe(true);
  });

  it('keeps an agent with no step inside a plan as an unnumbered node, after the step before it', () => {
    const view = aView({
      artifacts: [aLeadPlanRow({ revision: 1, steps: IDS.slice(1), createdAt: 500 })],
      delegations: [
        aStep({ key: 'a', step: '1', at: 1_000, planRevision: 1 }),
        {
          ...aStep({ key: 'x', step: '1', at: 1_500, state: 'running' }),
          request: { task: 'ad hoc scout' },
        },
        aStep({ key: 'b', step: '2', at: 2_000, planRevision: 1, state: 'running' }),
      ],
    });

    const [segment] = traceSegmentsOf({ view });
    const nodes = segment?.model.nodes ?? [];

    expect(nodes.map((node) => `${node.isNumbered ? node.step.label : 'loose'}`)).toEqual([
      '1',
      'loose',
      '2',
      '3',
    ]);
  });

  it('keeps a solo card, then draws a plan, as one card and one trace', () => {
    const view = aView({
      artifacts: [aLeadPlanRow({ revision: 1, steps: IDS.slice(1), createdAt: 5_000 })],
      delegations: [
        { ...aStep({ key: 'solo', step: '1', at: 1_000 }), request: { task: 'solo' } },
        aStep({ key: 'a', step: '1', at: 6_000, planRevision: 1 }),
      ],
    });

    const segments = traceSegmentsOf({ view });

    expect(segments.length).toBe(1);
    expect(segments[0]?.delegationIds.has('delegation-solo')).toBe(false);
  });

  it('lets a continued agent keep the step of the one it continues', () => {
    const first = aStep({ key: 'a', step: '1', verdict: 'not_ok' });
    const view = aView({
      delegations: [
        first,
        {
          ...aStep({ key: 'a2', step: '1', at: 2_000, retryOf: first.id }),
          request: { task: 'again' },
        },
        aStep({ key: 'b', step: '2', at: 3_000 }),
      ],
    });

    const [segment] = traceSegmentsOf({ view });

    expect(segment?.model.nodes.map((node) => node.step.label)).toEqual(['1', '2']);
  });

  it('keeps two lone stepped agents hours apart as two cards', () => {
    const view = aView({
      delegations: [
        aStep({ key: 'a', step: '1', at: 1_000 }),
        aStep({ key: 'b', step: '1', at: 9_000_000 }),
      ],
      askTimes: askTimesFrom({ times: [500, 5_000_000] }),
    });

    expect(traceSegmentsOf({ view })).toEqual([]);
  });

  it('draws a chain of two and then keeps a later lone agent a card', () => {
    const view = aView({
      delegations: [
        aStep({ key: 'a', step: '1', at: 1_000 }),
        aStep({ key: 'b', step: '2', at: 2_000 }),
        aStep({ key: 'c', step: '1', at: 9_000_000 }),
      ],
      askTimes: askTimesFrom({ times: [500, 5_000_000] }),
    });

    const segments = traceSegmentsOf({ view });

    expect(segments.length).toBe(1);
    expect(segments[0]?.delegationIds.has('delegation-c')).toBe(false);
  });

  it('keeps a continue after a note in the chain of its original', () => {
    const first = aStep({ key: 'a', step: '1', at: 1_000, verdict: 'not_ok' });
    const view = aView({
      delegations: [
        first,
        aStep({ key: 'b', step: '2', at: 2_000 }),
        {
          ...aStep({ key: 'a2', step: '1', at: 9_000_000, retryOf: first.id }),
          request: { task: 'again' },
        },
      ],
      askTimes: askTimesFrom({ times: [500, 5_000_000] }),
    });

    const segments = traceSegmentsOf({ view });

    expect(segments.length).toBe(1);
    expect(segments[0]?.delegationIds.has('delegation-a2')).toBe(true);
  });

  it('lets a stepless agent join a plan while a step still waits', () => {
    const view = aView({
      artifacts: [aLeadPlanRow({ revision: 1, steps: IDS.slice(1), createdAt: 500 })],
      delegations: [
        aStep({ key: 'a', step: '1', at: 1_000, planRevision: 1 }),
        aStep({ key: 'b', step: '2', at: 2_000, planRevision: 1 }),
        { ...aStep({ key: 'x', step: '1', at: 9_000_000 }), request: { task: 'scout' } },
      ],
    });

    const [segment] = traceSegmentsOf({ view });

    expect(segment?.delegationIds.has('delegation-x')).toBe(true);
  });

  it('keeps an agent after a finished plan a card', () => {
    const view = aView({
      artifacts: [aLeadPlanRow({ revision: 1, steps: IDS.slice(1), createdAt: 500 })],
      delegations: [
        aStep({ key: 'a', step: '1', at: 1_000, planRevision: 1 }),
        aStep({ key: 'b', step: '2', at: 2_000, planRevision: 1 }),
        aStep({ key: 'c3', step: '3', at: 3_000, planRevision: 1 }),
        { ...aStep({ key: 'late', step: '1', at: 9_000_000 }), request: { task: 'later' } },
      ],
    });

    const [segment] = traceSegmentsOf({ view });

    expect(segment?.delegationIds.has('delegation-late')).toBe(false);
  });

  it('keeps a continuation of a plan step in the plan', () => {
    const first = aStep({ key: 'a', step: '3', at: 3_000, planRevision: 1, verdict: 'not_ok' });
    const view = aView({
      artifacts: [aLeadPlanRow({ revision: 1, steps: IDS.slice(1), createdAt: 500 })],
      delegations: [
        aStep({ key: 'p', step: '1', at: 1_000, planRevision: 1 }),
        first,
        {
          ...aStep({ key: 'a2', step: '3', at: 4_000, state: 'running', retryOf: first.id }),
          request: { task: 'Continue 1' },
        },
      ],
    });

    const segments = traceSegmentsOf({ view });

    expect(segments.length).toBe(1);
    expect(segments[0]?.delegationIds.has('delegation-a2')).toBe(true);
  });

  it('keeps two solo agents apart across a stop and a new message', () => {
    const view = aView({
      delegations: [
        aStep({ key: 'a', step: '1', at: 1_000 }),
        aStep({ key: 'b', step: '1', at: 9_000_000 }),
      ],
      askTimes: askTimesOf({
        tree: { ...aTree({}), generation: 2 },
        rows: [
          userRowOf({ id: 'u1', createdAt: 5_000_000, generation: 1 }),
          userRowOf({ id: 'u2', createdAt: 20_000_000, generation: 2, state: 'pending' }),
        ],
      }),
    });

    expect(traceSegmentsOf({ view })).toEqual([]);
  });

  it('never cuts on a row the app wrote', () => {
    const view = aView({
      delegations: [
        aStep({ key: 'a', step: '1', at: 1_000 }),
        aStep({ key: 'b', step: '2', at: 9_000_000 }),
      ],
      askTimes: askTimesFrom({
        times: [],
        rows: ['system', 'continue'].map((origin, index) =>
          userRowOf({ id: `app${index}`, createdAt: 5_000_000 + index, origin }),
        ),
      }),
    });

    expect(traceSegmentsOf({ view }).length).toBe(1);
  });

  it('cuts on your answer to the Lead, because the question stands between the two agents', () => {
    const view = aView({
      delegations: [
        aStep({ key: 'a', step: '1', at: 1_000 }),
        aStep({ key: 'b', step: '2', at: 9_000_000 }),
      ],
      askTimes: askTimesFrom({
        times: [],
        rows: [userRowOf({ id: 'answer', createdAt: 5_000_000, origin: 'answers' })],
      }),
    });

    expect(traceSegmentsOf({ view })).toEqual([]);
  });

  it('keeps a continue of a continue in its chain', () => {
    const first = aStep({ key: 'a', step: '1', at: 1_000, verdict: 'not_ok' });
    const second = {
      ...aStep({ key: 'a2', step: '1', at: 2_000, retryOf: first.id, verdict: 'not_ok' }),
      request: SOLO,
    };
    const view = aView({
      delegations: [
        first,
        aStep({ key: 'b', step: '2', at: 1_500 }),
        second,
        { ...aStep({ key: 'a3', step: '1', at: 9_000_000, retryOf: second.id }), request: SOLO },
      ],
      askTimes: askTimesFrom({ times: [5_000_000] }),
    });

    const segments = traceSegmentsOf({ view });

    expect(segments.length).toBe(1);
    expect(segments[0]?.delegationIds.has('delegation-a3')).toBe(true);
  });

  it('keeps a continue of a continue of a plan step in the plan', () => {
    const first = aStep({ key: 'a', step: '3', at: 3_000, planRevision: 1, verdict: 'not_ok' });
    const second = {
      ...aStep({ key: 'a2', step: '3', at: 4_000, retryOf: first.id, verdict: 'not_ok' }),
      request: SOLO,
    };
    const view = aView({
      artifacts: [aLeadPlanRow({ revision: 1, steps: IDS.slice(1), createdAt: 500 })],
      delegations: [
        aStep({ key: 'p', step: '1', at: 1_000, planRevision: 1 }),
        first,
        second,
        {
          ...aStep({ key: 'a3', step: '3', at: 5_000, state: 'running', retryOf: second.id }),
          request: SOLO,
        },
      ],
    });

    const segments = traceSegmentsOf({ view });

    expect(segments.length).toBe(1);
    expect(segments[0]?.delegationIds.has('delegation-a3')).toBe(true);
    expect(segments[0]?.model.nodes.map((node) => node.step.label)).toEqual(['1', '2', '3']);
  });

  it('closes a plan with unrun steps once a message comes after it at rest', () => {
    const view = aView({
      artifacts: [aLeadPlanRow({ revision: 1, steps: IDS.slice(1), createdAt: 500 })],
      delegations: [
        aStep({ key: 'a', step: '1', at: 1_000, planRevision: 1 }),
        { ...aStep({ key: 'x', step: '1', at: 9_000_000 }), request: SOLO },
      ],
      askTimes: askTimesFrom({ times: [5_000_000] }),
    });

    const [segment] = traceSegmentsOf({ view });

    expect(segment?.delegationIds.has('delegation-x')).toBe(false);
  });

  it('keeps a failed agent out of the failed count while the Lead handles it', () => {
    const delegations = [
      aStep({ key: 'a', step: '1', state: 'settled', outcome: 'failed' }),
      aStep({ key: 'b', step: '2', state: 'running', at: 2_000 }),
    ];
    const stateOf = (phase: 'waiting' | 'blocked') =>
      traceSegmentsOf({ view: aView({ phase, delegations }) })[0]?.model.nodes[0]?.state;

    expect(stateOf('blocked')).toBe('notOk');
    expect(stateOf('waiting')).not.toBe('notOk');
  });
});
