// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { providersOutLineOf } from './providersOutLineOf';
import type { ProviderOut } from './providerFailureTypes';
import { standInLineOf } from './standInLineOf';

const NOW = new Date(2026, 11, 25, 14, 27).getTime();

const atLimit = (providerId: ProviderOut['providerId'], hour?: number): ProviderOut => ({
  providerId,
  cause: {
    kind: 'usage_limit',
    ...(hour !== undefined && { resetAtMs: new Date(2026, 11, 25, hour).getTime() }),
  },
  reason: null,
});

describe('providersOutLineOf', () => {
  it('names who is at a limit and who comes back first', () => {
    expect(
      providersOutLineOf({ outs: [atLimit('codex', 18), atLimit('anthropic', 16)], nowMs: NOW }),
    ).toBe('Codex and Claude are at their limit. Claude is back at 16:00.');
  });

  it('gives no time when nobody named one', () => {
    expect(
      providersOutLineOf({
        outs: [atLimit('codex'), atLimit('anthropic'), atLimit('cursor')],
        nowMs: NOW,
      }),
    ).toBe('Codex, Claude and Cursor are at their limit.');
  });

  it('says each reason when they differ', () => {
    expect(
      providersOutLineOf({
        outs: [
          atLimit('codex', 16),
          { providerId: 'anthropic', cause: { kind: 'authentication' }, reason: null },
        ],
        nowMs: NOW,
      }),
    ).toBe("Codex is at its limit until 16:00. Claude isn't signed in.");
  });

  it('says who answered in place of the provider that is out', () => {
    expect(
      standInLineOf({
        standIn: { out: atLimit('codex', 16), answeredBy: 'anthropic' },
        nowMs: NOW,
      }),
    ).toBe('Codex is at its limit until 16:00. Claude answered.');
    expect(
      standInLineOf({
        standIn: {
          out: { providerId: 'cursor', cause: { kind: 'unreachable' }, reason: null },
          answeredBy: 'codex',
        },
        nowMs: NOW,
      }),
    ).toBe("Cursor couldn't be reached. Codex answered.");
  });
});
