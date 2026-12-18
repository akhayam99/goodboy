import { PROVIDER_IDS } from '@goodboy/types';
import { describe, expect, it } from 'vitest';
import { AUTO_RESUMING_PROVIDERS, isAutoProviderResuming } from './providers';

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
});
