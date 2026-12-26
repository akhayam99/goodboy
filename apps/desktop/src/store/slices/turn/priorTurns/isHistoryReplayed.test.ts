import { describe, expect, it } from 'vitest';
import { isHistoryReplayed } from './isHistoryReplayed';

const base = {
  provider: 'anthropic',
  origin: undefined,
  kind: 'implementer',
  resumeSessionId: undefined,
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

  it('always replays on a provider that keeps no history', () => {
    expect(
      isHistoryReplayed({
        ...base,
        provider: 'codex',
        kind: 'auto',
        resumeSessionId: 'codex-thread',
      }),
    ).toBe(true);
  });
});
