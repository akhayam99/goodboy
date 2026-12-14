import { describe, expect, it } from 'vitest';
import { providerFailureOf } from './providerFailureOf';

describe('providerFailureOf', () => {
  it('names the provider errors that can move work', () => {
    expect(providerFailureOf({ message: 'Not logged in. Please run login.' })).toBe(
      'authentication',
    );
    expect(providerFailureOf({ message: '401 Unauthorized' })).toBe('authentication');
    expect(providerFailureOf({ message: 'You hit your usage limit for the week.' })).toBe(
      'usage_limit',
    );
    expect(providerFailureOf({ message: 'rate limit exceeded, 429' })).toBe('rate_limit');
    expect(providerFailureOf({ message: 'getaddrinfo ENOTFOUND api.example.com' })).toBe(
      'unreachable',
    );
    expect(providerFailureOf({ message: '503 service unavailable' })).toBe('unreachable');
  });

  it('leaves a work failure, an unknown model and an old CLI alone', () => {
    expect(providerFailureOf({ message: '3 tests failed in ledger-core' })).toBeNull();
    expect(providerFailureOf({ message: 'I cannot help with that request.' })).toBeNull();
    expect(
      providerFailureOf({
        message: 'The model "gpt-6" is not available for this account.',
      }),
    ).toBeNull();
    expect(
      providerFailureOf({
        message: '2.0.1 does not support this model; version 2.1.0 or newer is required',
      }),
    ).toBeNull();
  });
});
