import { describe, expect, it } from 'vitest';
import { asProvider } from './asProvider';

describe('asProvider', () => {
  it('accepts a valid provider', () => {
    expect(asProvider({ value: 'anthropic' })).toBe('anthropic');
  });

  it('rejects a provider not in the allow list', () => {
    expect(asProvider({ value: 'openai' })).toBeNull();
  });

  it('rejects null input', () => {
    expect(asProvider({ value: null })).toBeNull();
  });
});
