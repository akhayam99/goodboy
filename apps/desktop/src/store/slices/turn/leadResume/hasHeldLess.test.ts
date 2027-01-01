// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { brandId, type IsoDateTime, type ProviderRunId, type TurnEvent } from '@goodboy/types';
import { hasHeldLess } from './hasHeldLess';

const at = brandId<IsoDateTime>({ value: '2026-12-01T10:00:00.000Z' });

type RunParams = Readonly<{ run: number; tokens: number; session?: string }>;

const runOf = ({ run, tokens, session = 'copilot-1' }: RunParams): ReadonlyArray<TurnEvent> => {
  const runId = brandId<ProviderRunId>({ value: `run-${run}` });
  return [
    { kind: 'provider_session_init', runId, providerSessionId: session, at },
    {
      kind: 'usage',
      runId,
      usage: {
        inputTokens: 1,
        outputTokens: 1,
        cachedInputTokens: 0,
        contextTokens: tokens,
        estimatedCostUsd: 0,
      },
      at,
    },
  ];
};

describe('hasHeldLess', () => {
  it('sees a chat that holds much less than one turn before, in the same session', () => {
    expect(
      hasHeldLess({
        events: [...runOf({ run: 1, tokens: 150_000 }), ...runOf({ run: 2, tokens: 30_000 })],
      }),
    ).toBe(true);
  });

  it('is over once the next turn grew again', () => {
    expect(
      hasHeldLess({
        events: [
          ...runOf({ run: 1, tokens: 150_000 }),
          ...runOf({ run: 2, tokens: 30_000 }),
          ...runOf({ run: 3, tokens: 38_000 }),
        ],
      }),
    ).toBe(false);
  });

  it('says nothing for a new session, a short chat or a chat that grows', () => {
    expect(
      hasHeldLess({
        events: [
          ...runOf({ run: 1, tokens: 150_000 }),
          ...runOf({ run: 2, tokens: 9_000, session: 'copilot-2' }),
        ],
      }),
    ).toBe(false);
    expect(
      hasHeldLess({
        events: [...runOf({ run: 1, tokens: 9_000 }), ...runOf({ run: 2, tokens: 2_000 })],
      }),
    ).toBe(false);
    expect(
      hasHeldLess({
        events: [...runOf({ run: 1, tokens: 90_000 }), ...runOf({ run: 2, tokens: 95_000 })],
      }),
    ).toBe(false);
  });
});
