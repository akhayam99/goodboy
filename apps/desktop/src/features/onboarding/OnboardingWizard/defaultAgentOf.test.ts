import { describe, expect, it } from 'vitest';
import { defaultAgentOf } from './defaultAgentOf';

const NOTHING = { held: null, saved: null, policy: null, defaultProviderId: null } as const;

describe('who works first', () => {
  it('takes the only ready agent and never picks by rule among several', () => {
    expect(defaultAgentOf({ ...NOTHING, ready: ['codex'] })).toBe('codex');
    expect(defaultAgentOf({ ...NOTHING, ready: ['anthropic', 'codex'] })).toBeNull();
    expect(defaultAgentOf({ ...NOTHING, ready: [] })).toBeNull();
  });

  it('keeps the pick, then the saved one', () => {
    const ready = ['anthropic', 'codex', 'cursor'] as const;
    expect(defaultAgentOf({ ...NOTHING, held: 'codex', saved: 'anthropic', ready })).toBe('codex');
    expect(defaultAgentOf({ ...NOTHING, saved: 'anthropic', ready })).toBe('anthropic');
  });

  it('follows the workspace once it has an agent of its own, as the run does', () => {
    const ready = ['anthropic', 'codex', 'cursor'] as const;
    const policy = [
      { id: 'anthropic', state: 'off' },
      { id: 'cursor', state: 'on' },
      { id: 'codex', state: 'on' },
    ] as const;
    const mine = { held: 'codex', saved: 'anthropic' } as const;
    expect(defaultAgentOf({ ...mine, policy, defaultProviderId: null, ready })).toBe('cursor');
    expect(defaultAgentOf({ ...mine, policy: null, defaultProviderId: 'cursor', ready })).toBe(
      'cursor',
    );
  });

  it('asks when the agent of the workspace is not ready and several others are', () => {
    const own = { ...NOTHING, held: 'codex', defaultProviderId: 'cursor' } as const;
    expect(defaultAgentOf({ ...own, ready: ['anthropic', 'codex'] })).toBeNull();
    expect(defaultAgentOf({ ...own, ready: ['anthropic'] })).toBe('anthropic');
  });

  it('forgets a pick that is not ready any more', () => {
    expect(defaultAgentOf({ ...NOTHING, held: 'codex', ready: ['anthropic'] })).toBe('anthropic');
  });
});
