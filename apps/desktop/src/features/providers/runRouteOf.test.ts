import { describe, expect, it } from 'vitest';
import { runRouteOf } from './runRouteOf';

describe('runRouteOf', () => {
  it('names a sign in for a provider that runs on its own login', () => {
    expect(runRouteOf({ provider: 'anthropic', model: 'claude-sonnet-5' })).toBe('Sign in');
    expect(runRouteOf({ provider: 'codex', model: 'gpt-6-astra' })).toBe('Sign in');
  });

  it('names the key by its display name and never carries a value', () => {
    expect(
      runRouteOf({ provider: 'anthropic', model: 'claude-sonnet-5', keyLabel: 'Harborline key' }),
    ).toBe('Harborline key');
  });

  it('names a provider that needs a key but has none as nothing, never a guess', () => {
    expect(runRouteOf({ provider: 'openrouter', model: 'acme/ledger-core' })).toBeNull();
  });

  it('names the gateway of a custom provider, and nothing once it was removed', () => {
    expect(runRouteOf({ provider: 'custom', model: 'unknown-model' })).toBeNull();
  });
});
