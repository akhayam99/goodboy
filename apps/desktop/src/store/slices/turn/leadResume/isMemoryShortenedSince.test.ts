// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { brandId, type IsoDateTime, type ProviderRunId, type TurnEvent } from '@goodboy/types';
import { isMemoryShortenedSince } from './isMemoryShortenedSince';

const at = brandId<IsoDateTime>({ value: '2026-12-01T10:00:00.000Z' });
const runIdOf = ({ run }: { readonly run: number }) =>
  brandId<ProviderRunId>({ value: `run-${run}` });

const delivery = ({ run }: { readonly run: number }): TurnEvent => ({
  kind: 'user_text',
  runId: runIdOf({ run }),
  text: 'RUN LEDGER',
  deliveredBy: 'auto',
  at,
});
const shortened = ({ run }: { readonly run: number }): TurnEvent => ({
  kind: 'decision_note',
  runId: runIdOf({ run }),
  message: 'The chat got long.',
  memory: 'shortened',
  at,
});
const done = ({ run }: { readonly run: number }): TurnEvent => ({
  kind: 'done',
  runId: runIdOf({ run }),
  at,
});

describe('isMemoryShortenedSince', () => {
  it('is true on the turn after the one in which the provider shortened the chat', () => {
    expect(
      isMemoryShortenedSince({
        events: [
          delivery({ run: 1 }),
          shortened({ run: 1 }),
          done({ run: 1 }),
          delivery({ run: 2 }),
        ],
      }),
    ).toBe(true);
  });

  it('is false once a later delivery ended well', () => {
    expect(
      isMemoryShortenedSince({
        events: [
          delivery({ run: 1 }),
          shortened({ run: 1 }),
          done({ run: 1 }),
          delivery({ run: 2 }),
          done({ run: 2 }),
          delivery({ run: 3 }),
        ],
      }),
    ).toBe(false);
  });

  it('is false after a delivery on a provider that only reports its usage', () => {
    const usage = {
      inputTokens: 10,
      outputTokens: 10,
      cachedInputTokens: 0,
      estimatedCostUsd: 0,
    };
    expect(
      isMemoryShortenedSince({
        events: [
          delivery({ run: 1 }),
          shortened({ run: 1 }),
          done({ run: 1 }),
          delivery({ run: 2 }),
          { kind: 'usage', runId: runIdOf({ run: 2 }), usage, at },
          delivery({ run: 3 }),
        ],
      }),
    ).toBe(false);
  });

  it('stays true when the delivery after it failed', () => {
    expect(
      isMemoryShortenedSince({
        events: [
          delivery({ run: 1 }),
          shortened({ run: 1 }),
          done({ run: 1 }),
          delivery({ run: 2 }),
          done({ run: 2 }),
          { kind: 'error', runId: runIdOf({ run: 2 }), message: 'stopped', at },
          delivery({ run: 3 }),
        ],
      }),
    ).toBe(true);
  });

  it('stays true while the delivery after it did not end', () => {
    expect(
      isMemoryShortenedSince({
        events: [
          delivery({ run: 1 }),
          shortened({ run: 1 }),
          done({ run: 1 }),
          delivery({ run: 2 }),
          delivery({ run: 3 }),
        ],
      }),
    ).toBe(true);
  });

  it('is unknown when the events do not reach an ended delivery', () => {
    expect(isMemoryShortenedSince({ events: [delivery({ run: 1 })] })).toBeNull();
    expect(isMemoryShortenedSince({ events: [] })).toBeNull();
  });
});
