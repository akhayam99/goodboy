import { describe, expect, it } from 'vitest';
import { isHistoryReplayed } from './isHistoryReplayed';

const base = {
  provider: 'anthropic',
  origin: undefined,
  kind: 'implementer',
  resumeSessionId: undefined,
  isSessionLost: false,
} as const;

describe('isHistoryReplayed', () => {
  it('replays on a provider with a session of its own only when it has none to resume', () => {
    expect(isHistoryReplayed(base)).toBe(true);
    expect(isHistoryReplayed({ ...base, resumeSessionId: 'claude-session' })).toBe(false);
  });

  it('leaves the Lead, and a turn Auto delivers, to the text Auto writes', () => {
    expect(isHistoryReplayed({ ...base, kind: 'auto' })).toBe(false);
    expect(isHistoryReplayed({ ...base, origin: 'delegation' })).toBe(false);
  });

  it('replays a turn Auto delivers when the provider lost its session, never the Lead', () => {
    const lost = { ...base, isSessionLost: true };
    expect(isHistoryReplayed({ ...lost, origin: 'delegation' })).toBe(true);
    expect(isHistoryReplayed({ ...lost, kind: 'auto' })).toBe(false);
  });

  it('always replays on a provider that keeps no history', () => {
    const codex = { ...base, provider: 'codex', resumeSessionId: 'codex-thread' } as const;
    expect(isHistoryReplayed(codex)).toBe(true);
    expect(isHistoryReplayed({ ...codex, origin: 'delegation' })).toBe(true);
    expect(isHistoryReplayed({ ...codex, kind: 'auto', origin: 'mount-continuation' })).toBe(true);
  });

  it('never replays a delivery to the Lead, which carries its own state', () => {
    expect(
      isHistoryReplayed({ ...base, provider: 'codex', kind: 'auto', origin: 'delegation' }),
    ).toBe(false);
  });
});
