import { describe, expect, it } from 'vitest';
import { agentsCardProgressOf } from './agentsCardProgressOf';

describe('agentsCardProgressOf', () => {
  it('counts only done rows against all rows', () => {
    expect(agentsCardProgressOf({ states: ['done', 'failed', 'running'] })).toBe('1 of 3 done');
  });

  it('reads 0 of 1 for one agent that runs', () => {
    expect(agentsCardProgressOf({ states: ['running'] })).toBe('0 of 1 done');
  });

  it('says nothing for a card with no agent', () => {
    expect(agentsCardProgressOf({ states: [] })).toBeNull();
  });
});
