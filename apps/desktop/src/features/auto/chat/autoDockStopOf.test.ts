// @vitest-environment node
import { describe, expect, it, vi } from 'vitest';
import { aDelegation, aPlanRow, aView } from '../testing/autoViewFixtures';
import { autoDockStopOf } from './autoDockStopOf';

const ROOT = { status: 'running', stoppedBy: undefined, stoppedAt: undefined } as const;

describe('autoDockStopOf', () => {
  it('says where the trace is now and offers Show in chat, only while agents run', () => {
    const view = aView({
      phase: 'waiting',
      delegations: [aDelegation({ key: 'impl', role: 'implementer', state: 'running' })],
    });
    const showTrace = vi.fn();
    const now = {
      step: 7,
      total: 10,
      runningCount: 2,
      segmentKey: 'plan-a',
      sentence: '2 agents working, 1 of 10 done',
    };

    const stop = autoDockStopOf({
      view,
      rootTurn: null,
      rootAgent: ROOT,
      isStopping: false,
      stop: vi.fn(),
      now,
      showTrace,
    });
    const quiet = autoDockStopOf({
      view,
      rootTurn: null,
      rootAgent: ROOT,
      isStopping: false,
      stop: vi.fn(),
    });

    expect(stop).toMatchObject({ label: 'Stop run', sentence: now.sentence });
    stop?.show?.run();
    expect(showTrace).toHaveBeenCalledOnce();
    expect(quiet?.show).toBeUndefined();
  });

  it('carries the notes and plan actions into the strip', () => {
    const view = aView({
      phase: 'waiting',
      delegations: [aDelegation({ key: 'impl', role: 'implementer', state: 'running' })],
    });
    const run = vi.fn();

    const stop = autoDockStopOf({
      view,
      rootTurn: null,
      rootAgent: ROOT,
      isStopping: false,
      stop: vi.fn(),
      extras: [{ label: 'See notes', run }],
    });

    expect(stop?.extras?.map((extra) => extra.label)).toEqual(['See notes']);
  });

  it('keeps the stop in the live line at the limit, with no running sentence of its own', () => {
    const view = aView({
      phase: 'waiting',
      spentUsd: 10,
      capUsd: 10,
      delegations: [aDelegation({ key: 'impl', role: 'implementer', state: 'running' })],
    });

    const stop = autoDockStopOf({
      view,
      rootTurn: null,
      rootAgent: ROOT,
      isStopping: false,
      stop: vi.fn(),
    });

    expect(stop).toMatchObject({ label: 'Stop run', phase: 'idle', sentence: '' });
  });

  it('offers the stop of a plan that waits while a sibling agent runs', () => {
    const view = aView({
      phase: 'waiting',
      artifacts: [aPlanRow()],
      delegations: [aDelegation({ key: 'impl', role: 'implementer', state: 'running' })],
    });

    const stop = autoDockStopOf({
      view,
      rootTurn: null,
      rootAgent: ROOT,
      isStopping: false,
      stop: vi.fn(),
    });

    expect(stop?.label).toBe('Stop run');
  });

  it('names the run it stops, the Lead and its agents together', () => {
    const view = aView({
      phase: 'waiting',
      delegations: [
        aDelegation({ key: 'impl', role: 'implementer', state: 'running' }),
        aDelegation({ key: 'test', role: 'tester', state: 'running' }),
      ],
    });

    const stop = autoDockStopOf({
      view,
      rootTurn: null,
      rootAgent: ROOT,
      isStopping: false,
      stop: vi.fn(),
    });

    expect(stop?.label).toBe('Stop run');
  });

  it('offers none for a tree that rests', () => {
    expect(
      autoDockStopOf({
        view: aView({ phase: 'done' }),
        rootTurn: null,
        rootAgent: ROOT,
        isStopping: false,
        stop: vi.fn(),
      }),
    ).toBeNull();
  });
});
