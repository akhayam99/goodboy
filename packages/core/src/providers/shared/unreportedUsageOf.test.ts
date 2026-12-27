import { describe, expect, it } from 'vitest';
import type { IsoDateTime, TurnEvent } from '@goodboy/types';
import { brandId } from '@goodboy/types';
import { nextProviderRunId } from '@goodboy/types/testing';
import { parseAnthropicEnvelopeLine, type ParseContext } from './anthropic-envelope-parser';
import { unreportedUsageOf } from './unreportedUsageOf';

const at = brandId<IsoDateTime>({ value: '2026-05-07T00:00:00.000Z' });

type FeedParams = {
  readonly ctx: ParseContext;
  readonly payload: Record<string, unknown>;
};

const makeCtx = (): ParseContext => ({ runId: nextProviderRunId(), now: () => at });

const feed = ({ ctx, payload }: FeedParams): ReadonlyArray<TurnEvent> =>
  parseAnthropicEnvelopeLine(JSON.stringify(payload), ctx, {
    adapter: 'anthropic',
    logTag: 'claude-adapter',
  });

const usagesOf = ({ events }: { readonly events: ReadonlyArray<TurnEvent> }) =>
  events.flatMap((event) => (event.kind === 'usage' ? [event.usage] : []));

type RequestParams = {
  readonly id: string;
  readonly input: number;
  readonly parent?: string;
};

const request = ({ id, input, parent }: RequestParams): Record<string, unknown> => ({
  type: 'assistant',
  parent_tool_use_id: parent ?? null,
  message: { id, content: [], usage: { input_tokens: input, output_tokens: 5 } },
});

const doneWithoutUsage = { type: 'result', subtype: 'success', result: 'Done.' };

const doneWithUsage = { ...doneWithoutUsage, usage: { input_tokens: 900, output_tokens: 90 } };

describe('unreportedUsageOf', () => {
  it('sums the requests of the main agent and leaves out those of a helper', () => {
    const ctx = makeCtx();
    feed({ ctx, payload: request({ id: 'msg_a', input: 100 }) });
    feed({ ctx, payload: request({ id: 'msg_b', input: 40 }) });
    feed({ ctx, payload: request({ id: 'msg_helper', input: 7_000, parent: 'toolu_1' }) });

    const event = unreportedUsageOf({ ctx });

    expect(usagesOf({ events: event === null ? [] : [event] })).toMatchObject([
      { inputTokens: 140, outputTokens: 10 },
    ]);
  });

  it('has nothing left to report after a result that carried the usage', () => {
    const ctx = makeCtx();
    feed({ ctx, payload: request({ id: 'msg_a', input: 100 }) });

    expect(usagesOf({ events: feed({ ctx, payload: doneWithUsage }) })).toMatchObject([
      { inputTokens: 900, outputTokens: 90 },
    ]);
    expect(unreportedUsageOf({ ctx })).toBeNull();
  });

  it('counts the requests once when the result carries no usage', () => {
    const ctx = makeCtx();
    feed({ ctx, payload: request({ id: 'msg_a', input: 100 }) });
    feed({ ctx, payload: request({ id: 'msg_b', input: 40 }) });

    expect(usagesOf({ events: feed({ ctx, payload: doneWithoutUsage }) })).toMatchObject([
      { inputTokens: 140, outputTokens: 10, contextTokens: 45 },
    ]);
    expect(unreportedUsageOf({ ctx })).toBeNull();
  });
});
