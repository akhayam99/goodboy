import { describe, expect, it } from 'vitest';
import { defaultAgentOf } from './defaultAgentOf';

const NOTHING = { held: null, saved: null, policy: null } as const;

describe('who works first', () => {
  it('takes the only ready agent and never picks by rule among several', () => {
    expect(defaultAgentOf({ ...NOTHING, ready: ['codex'] })).toBe('codex');
    expect(defaultAgentOf({ ...NOTHING, ready: ['anthropic', 'codex'] })).toBeNull();
    expect(defaultAgentOf({ ...NOTHING, ready: [] })).toBeNull();
  });

  it('keeps the pick, then the saved one, then the order of the workspace', () => {
    const ready = ['anthropic', 'codex', 'cursor'] as const;
    const policy = [
      { id: 'anthropic', state: 'off' },
      { id: 'cursor', state: 'on' },
      { id: 'codex', state: 'on' },
    ] as const;
    expect(defaultAgentOf({ held: 'codex', saved: 'anthropic', policy, ready })).toBe('codex');
    expect(defaultAgentOf({ held: null, saved: 'anthropic', policy, ready })).toBe('anthropic');
    expect(defaultAgentOf({ held: null, saved: 'gemini', policy, ready })).toBe('cursor');
  });

  it('forgets a pick that is not ready any more', () => {
    expect(defaultAgentOf({ ...NOTHING, held: 'codex', ready: ['anthropic'] })).toBe('anthropic');
  });
});
