import { describe, expect, it } from 'vitest';
import { isTreeAtWork } from './isTreeAtWork';

const quiet = { phase: 'waiting', stopState: 'none', activeRunId: null } as const;

describe('isTreeAtWork', () => {
  it('is quiet when the Lead only waits for the person', () => {
    expect(isTreeAtWork({ tree: quiet, delegations: [{ state: 'awaiting_confirm' }] })).toBe(false);
    expect(isTreeAtWork({ tree: quiet, delegations: [{ state: 'paused' }] })).toBe(false);
  });

  it('is at work with an agent that runs or waits for a slot', () => {
    expect(isTreeAtWork({ tree: quiet, delegations: [{ state: 'running' }] })).toBe(true);
    expect(isTreeAtWork({ tree: quiet, delegations: [{ state: 'accepted' }] })).toBe(true);
  });

  it('is at work between two turns of the Lead, before the next one starts', () => {
    expect(isTreeAtWork({ tree: { ...quiet, phase: 'merging' }, delegations: [] })).toBe(true);
  });

  it('is never at work once it stopped', () => {
    expect(
      isTreeAtWork({ tree: { ...quiet, phase: 'stopped' }, delegations: [{ state: 'running' }] }),
    ).toBe(false);
  });
});
