// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { aStep } from '../../testing/traceFixtures';
import { aView } from '../../testing/autoViewFixtures';
import { traceModelOf } from './traceModelOf';

describe('traceModelOf', () => {
  it('reads a chain of two steps as one trace named Chain', () => {
    const view = aView({
      delegations: [
        aStep({ key: 'b', step: '2', at: 2_000, state: 'running' }),
        aStep({ key: 'a', step: '1', at: 1_000 }),
      ],
    });

    const trace = traceModelOf({ view });

    expect(trace?.name).toBe('Chain');
    expect(trace?.nodes.map((node) => node.step.label)).toEqual(['1', '2']);
    expect(trace?.nodes.map((node) => node.state)).toEqual(['done', 'running']);
  });

  it('draws plain cards when one agent has no step id', () => {
    const view = aView({
      delegations: [
        aStep({ key: 'a', step: '1' }),
        { ...aStep({ key: 'b', step: '2' }), request: { task: 'no step here' } },
      ],
    });

    expect(traceModelOf({ view })).toBeNull();
  });

  it('draws no trace for one agent', () => {
    expect(
      traceModelOf({ view: aView({ delegations: [aStep({ key: 'a', step: '1' })] }) }),
    ).toBeNull();
  });

  it('names a plan by its revision and puts side by side steps in order', () => {
    const view = aView({
      delegations: [
        aStep({ key: 'x', step: '7b', at: 3_000, state: 'running', planRevision: 2 }),
        aStep({ key: 'y', step: '7a', at: 3_001, state: 'running', planRevision: 2 }),
        aStep({ key: 'z', step: '6', at: 1_000, planRevision: 2 }),
      ],
    });

    const trace = traceModelOf({ view });

    expect(trace?.name).toBe('Plan v2');
    expect(trace?.nodes.map((node) => node.step.label)).toEqual(['6', '7a', '7b']);
    expect(trace?.stepNumbers).toEqual([6, 7]);
  });

  it('marks a not ok verdict and a failed agent as not ok, a queued one as waiting', () => {
    const view = aView({
      delegations: [
        aStep({ key: 'a', step: '1', verdict: 'not_ok', needs: 'a fix in pricing.ts' }),
        aStep({ key: 'b', step: '2', state: 'settled', outcome: 'failed' }),
        aStep({ key: 'c', step: '3', state: 'accepted' }),
      ],
    });

    const trace = traceModelOf({ view });

    expect(trace?.nodes.map((node) => node.state)).toEqual(['notOk', 'notOk', 'waiting']);
    expect(trace?.nodes[0]?.needs).toBe('a fix in pricing.ts');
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

    const trace = traceModelOf({ view });

    expect(trace?.nodes.map((node) => node.step.label)).toEqual(['1', '2']);
  });
});
