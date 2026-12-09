import { describe, expect, it } from 'vitest';
import { mcpFailureOf } from './mcpFailure';

describe('mcpFailureOf', () => {
  it('reads the server that needs a sign-in', () => {
    expect(mcpFailureOf({ text: 'figma: needs authentication' })).toEqual({
      kind: 'needs_auth',
      server: 'figma',
    });
    expect(mcpFailureOf({ text: 'notify-relay requires_authentication' })).toEqual({
      kind: 'needs_auth',
      server: 'notify-relay',
    });
  });

  it('gives no server when none precedes the phrase', () => {
    expect(mcpFailureOf({ text: 'needs authentication' })).toBeNull();
  });

  it('stays fast on a long run of dashes', () => {
    const text = `${'-'.repeat(200_000)}x`;
    const started = performance.now();
    expect(mcpFailureOf({ text })).toBeNull();
    expect(performance.now() - started).toBeLessThan(500);
  });
});
