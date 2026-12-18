import { PROVIDER_IDS } from '@goodboy/types';
import { describe, expect, it } from 'vitest';
import { AUTO_RESUMING_PROVIDERS, isAutoProviderResuming, isReadOnlyEnforced } from './providers';

describe('auto providers', () => {
  it('names Claude as the only child provider that resumes a session', () => {
    expect(isAutoProviderResuming({ provider: 'anthropic' })).toBe(true);
    expect(isAutoProviderResuming({ provider: 'codex' })).toBe(false);
  });

  it('keeps the resuming list to providers the app knows', () => {
    for (const provider of AUTO_RESUMING_PROVIDERS) {
      expect(PROVIDER_IDS).toContain(provider);
    }
  });

  it('names the providers whose read only mode is not enforced', () => {
    for (const provider of ['opencode', 'openrouter', 'moonshot', 'custom', 'acp']) {
      expect(isReadOnlyEnforced({ provider })).toBe(false);
    }
    for (const provider of ['anthropic', 'codex', 'cursor', 'gemini', 'copilot']) {
      expect(isReadOnlyEnforced({ provider })).toBe(true);
    }
  });
});
