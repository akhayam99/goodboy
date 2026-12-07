// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { runKindPhaseOf } from './runKindPhaseOf';

describe('runKindPhaseOf', () => {
  it('is read-only while the agent works', () => {
    expect(runKindPhaseOf({ status: 'running' })).toBe('live');
    expect(runKindPhaseOf({ status: 'pending' })).toBe('live');
  });

  it('offers a restart when the agent failed, blocked or was stopped', () => {
    expect(runKindPhaseOf({ status: 'failed' })).toBe('ended');
    expect(runKindPhaseOf({ status: 'blocked' })).toBe('ended');
    expect(runKindPhaseOf({ status: 'stopped' })).toBe('ended');
  });

  it('offers a new run once the agent finished', () => {
    expect(runKindPhaseOf({ status: 'completed' })).toBe('finished');
    expect(runKindPhaseOf({ status: null })).toBe('finished');
  });
});
