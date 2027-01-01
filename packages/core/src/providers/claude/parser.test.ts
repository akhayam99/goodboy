import { describe, expect, it, vi } from 'vitest';
import type { IsoDateTime, ProviderRunId, TurnEvent } from '@goodboy/types';
import { parseStreamJsonLine, type ParseContext } from './parser';
import { resetTextBoundary } from '../shared/text-boundary';
import { RATE_LIMIT_FIXTURES } from '../limits/rateLimitFixtures';

const at = '2026-05-07T00:00:00.000Z' as IsoDateTime;
const ctx: ParseContext = {
  runId: 'run_1' as ProviderRunId,
  now: () => at,
};

function parse(line: string): ReadonlyArray<TurnEvent> {
  return parseStreamJsonLine(line, ctx);
}

describe('parseStreamJsonLine', () => {
  it('returns nothing for empty / blank lines', () => {
    expect(parse('')).toEqual([]);
    expect(parse('   ')).toEqual([]);
  });

  it('returns nothing for malformed json', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    expect(parse('{not json')).toEqual([]);
    expect(warn).toHaveBeenCalledWith(
      '[claude-adapter] dropped a stream-json line that is not json',
    );
    warn.mockRestore();
  });

  it('ignores system events without session id', () => {
    expect(parse(JSON.stringify({ type: 'system', subtype: 'init' }))).toEqual([]);
    expect(parse(JSON.stringify({ type: 'system', subtype: 'other' }))).toEqual([]);
  });

  it('emits provider_session_init for system init events with session_id', () => {
    const events = parse(
      JSON.stringify({ type: 'system', subtype: 'init', session_id: 'sess-123' }),
    );
    expect(events).toEqual([
      { kind: 'provider_session_init', runId: ctx.runId, providerSessionId: 'sess-123', at },
    ]);
  });

  it('emits assistant_text for text content blocks', () => {
    const events = parse(
      JSON.stringify({
        type: 'assistant',
        message: {
          content: [{ type: 'text', text: 'hello' }],
        },
      }),
    );
    expect(events).toEqual([{ kind: 'assistant_text', runId: ctx.runId, delta: 'hello', at }]);
  });

  it('inserts a blank line between two text blocks separated by a tool_use, when the first has none', () => {
    resetTextBoundary({ runId: ctx.runId });
    parse(
      JSON.stringify({
        type: 'assistant',
        message: { content: [{ type: 'text', text: 'final report.' }] },
      }),
    );
    const events = parse(
      JSON.stringify({
        type: 'assistant',
        message: { content: [{ type: 'text', text: 'Now let me read the file.' }] },
      }),
    );
    expect(events).toEqual([
      { kind: 'assistant_text', runId: ctx.runId, delta: '\n\nNow let me read the file.', at },
    ]);
  });

  it('does not double the blank line when the prior block already ends with one', () => {
    resetTextBoundary({ runId: ctx.runId });
    parse(
      JSON.stringify({
        type: 'assistant',
        message: { content: [{ type: 'text', text: 'final report.\n\n' }] },
      }),
    );
    const events = parse(
      JSON.stringify({
        type: 'assistant',
        message: { content: [{ type: 'text', text: 'Now let me read the file.' }] },
      }),
    );
    expect(events).toEqual([
      { kind: 'assistant_text', runId: ctx.runId, delta: 'Now let me read the file.', at },
    ]);
  });

  it('emits tool_call_start for tool_use blocks', () => {
    const events = parse(
      JSON.stringify({
        type: 'assistant',
        message: {
          content: [
            {
              type: 'tool_use',
              id: 'tool_1',
              name: 'Bash',
              input: { command: 'ls' },
            },
          ],
        },
      }),
    );
    expect(events).toEqual([
      {
        kind: 'tool_call_start',
        runId: ctx.runId,
        toolUseId: 'tool_1',
        toolName: 'Bash',
        input: { command: 'ls' },
        at,
      },
    ]);
  });

  it('also emits file_edit for Write tool', () => {
    const events = parse(
      JSON.stringify({
        type: 'assistant',
        message: {
          content: [
            {
              type: 'tool_use',
              id: 't',
              name: 'Write',
              input: { file_path: '/tmp/x.ts' },
            },
          ],
        },
      }),
    );
    expect(events.some((e) => e.kind === 'file_edit')).toBe(true);
    const fileEdit = events.find((e) => e.kind === 'file_edit');
    expect(fileEdit).toMatchObject({ path: '/tmp/x.ts', editType: 'create' });
  });

  it('emits modify for Edit tool', () => {
    const events = parse(
      JSON.stringify({
        type: 'assistant',
        message: {
          content: [
            {
              type: 'tool_use',
              id: 't',
              name: 'Edit',
              input: { file_path: '/tmp/x.ts', old_string: 'a', new_string: 'b' },
            },
          ],
        },
      }),
    );
    const edit = events.find((e) => e.kind === 'file_edit');
    expect(edit).toMatchObject({ path: '/tmp/x.ts', editType: 'modify' });
  });

  it('emits tool_call_end for user tool_result blocks', () => {
    const events = parse(
      JSON.stringify({
        type: 'user',
        message: {
          content: [
            {
              type: 'tool_result',
              tool_use_id: 'tool_1',
              content: 'output',
              is_error: false,
            },
          ],
        },
      }),
    );
    expect(events[0]).toMatchObject({
      kind: 'tool_call_end',
      toolUseId: 'tool_1',
      output: 'output',
      isError: false,
    });
  });

  it('emits usage + done from result success', () => {
    const events = parse(
      JSON.stringify({
        type: 'result',
        subtype: 'success',
        usage: {
          input_tokens: 10,
          output_tokens: 5,
          cache_read_input_tokens: 2,
          cache_creation_input_tokens: 3,
        },
      }),
    );
    expect(events).toHaveLength(2);
    expect(events[0]).toMatchObject({
      kind: 'usage',
      usage: {
        inputTokens: 10,
        outputTokens: 5,
        cachedInputTokens: 2,
        cacheCreationInputTokens: 3,
      },
    });
    expect(events[1]).toMatchObject({ kind: 'done' });
  });

  it('reads the one hour part of the cache write from the result and from a large request', () => {
    const turnContext: ParseContext = { ...ctx };
    const written = {
      cache_creation_input_tokens: 120_000,
      cache_creation: { ephemeral_5m_input_tokens: 20_000, ephemeral_1h_input_tokens: 100_000 },
    };
    parseStreamJsonLine(
      JSON.stringify({ type: 'assistant', message: { id: 'msg_a', content: [], usage: written } }),
      turnContext,
    );

    const events = parseStreamJsonLine(
      JSON.stringify({ type: 'result', subtype: 'success', usage: written }),
      turnContext,
    );

    expect(events[0]).toMatchObject({
      kind: 'usage',
      usage: {
        cacheCreationInputTokens: 120_000,
        longCacheWriteInputTokens: 100_000,
        largeRequests: [{ cacheCreationInputTokens: 120_000, longCacheWriteInputTokens: 100_000 }],
      },
    });
  });

  it('reports no one hour part when the result has no cache write split', () => {
    const events = parse(
      JSON.stringify({
        type: 'result',
        subtype: 'success',
        usage: { cache_creation_input_tokens: 3 },
      }),
    );

    expect(events[0]).toMatchObject({ kind: 'usage' });
    expect(events[0]).not.toHaveProperty('usage.longCacheWriteInputTokens');
  });

  it('uses the last assistant API call for context tokens', () => {
    const turnContext: ParseContext = {
      runId: 'run_context' as ProviderRunId,
      now: () => at,
    };
    const assistantUsages = [
      {
        input_tokens: 10,
        output_tokens: 1,
        cache_read_input_tokens: 20,
        cache_creation_input_tokens: 30,
      },
      {
        input_tokens: 40,
        output_tokens: 2,
        cache_read_input_tokens: 50,
        cache_creation_input_tokens: 60,
      },
      {
        input_tokens: 70,
        output_tokens: 3,
        cache_read_input_tokens: 80,
        cache_creation_input_tokens: 90,
      },
    ];
    for (const usage of assistantUsages) {
      parseStreamJsonLine(
        JSON.stringify({ type: 'assistant', message: { content: [], usage } }),
        turnContext,
      );
    }
    const events = parseStreamJsonLine(
      JSON.stringify({
        type: 'result',
        subtype: 'success',
        usage: {
          input_tokens: 1_000,
          output_tokens: 500,
          cache_read_input_tokens: 2_000,
          cache_creation_input_tokens: 3_000,
        },
      }),
      turnContext,
    );

    expect(events[0]).toMatchObject({
      kind: 'usage',
      usage: { contextTokens: 243 },
    });
  });

  it('reports each request above 100,000 prompt tokens once, by message id', () => {
    const turnContext: ParseContext = { ...ctx };
    const large = {
      input_tokens: 10_000,
      output_tokens: 40,
      cache_read_input_tokens: 95_000,
      cache_creation_input_tokens: 0,
    };
    const small = { input_tokens: 500, output_tokens: 10, cache_read_input_tokens: 1_000 };
    const lines = [
      { id: 'msg_a', usage: small },
      { id: 'msg_b', usage: large },
      { id: 'msg_b', usage: { ...large, output_tokens: 90 } },
    ];
    for (const message of lines) {
      parseStreamJsonLine(
        JSON.stringify({ type: 'assistant', message: { content: [], ...message } }),
        turnContext,
      );
    }
    const events = parseStreamJsonLine(
      JSON.stringify({ type: 'result', subtype: 'success', usage: { input_tokens: 10_500 } }),
      turnContext,
    );

    expect(events[0]).toMatchObject({
      kind: 'usage',
      usage: {
        largeRequests: [
          {
            inputTokens: 10_000,
            outputTokens: 90,
            cachedInputTokens: 95_000,
            cacheCreationInputTokens: 0,
          },
        ],
      },
    });
    expect(turnContext.largeRequests).toBeUndefined();
  });

  it('omits large requests when every request stays within 100,000 prompt tokens', () => {
    const turnContext: ParseContext = { ...ctx };
    parseStreamJsonLine(
      JSON.stringify({
        type: 'assistant',
        message: { id: 'msg_a', content: [], usage: { input_tokens: 500 } },
      }),
      turnContext,
    );
    const events = parseStreamJsonLine(
      JSON.stringify({ type: 'result', subtype: 'success', usage: { input_tokens: 500 } }),
      turnContext,
    );

    expect(events[0]).toMatchObject({ kind: 'usage' });
    expect(events[0]).not.toHaveProperty('usage.largeRequests');
  });

  it('leaves context tokens unknown without assistant usage', () => {
    const turnContext: ParseContext = {
      runId: 'run_without_context' as ProviderRunId,
      now: () => at,
    };
    const events = parseStreamJsonLine(
      JSON.stringify({
        type: 'result',
        subtype: 'success',
        usage: { input_tokens: 100, output_tokens: 20 },
      }),
      turnContext,
    );
    const usage = events.find((event) => event.kind === 'usage');

    expect(usage?.kind === 'usage' ? usage.usage.contextTokens : null).toBeUndefined();
  });

  it('emits a permission_request per permission_denials entry, before done', () => {
    const events = parse(
      JSON.stringify({
        type: 'result',
        subtype: 'success',
        permission_denials: [
          {
            tool_name: 'Write',
            tool_use_id: 'toolu_1',
            tool_input: { file_path: '/tmp/x/out.txt', content: 'hi' },
          },
        ],
      }),
    );
    expect(events).toEqual([
      {
        kind: 'permission_request',
        runId: ctx.runId,
        toolUseId: 'toolu_1',
        toolName: 'Write',
        input: { file_path: '/tmp/x/out.txt', content: 'hi' },
        at,
      },
      { kind: 'done', runId: ctx.runId, at },
    ]);
  });

  it('emits no permission_request when the result carries no denials', () => {
    const events = parse(JSON.stringify({ type: 'result', subtype: 'success' }));
    expect(events.some((e) => e.kind === 'permission_request')).toBe(false);
  });

  it('skips malformed permission_denials entries', () => {
    const events = parse(
      JSON.stringify({
        type: 'result',
        subtype: 'success',
        permission_denials: [
          { tool_use_id: 'toolu_2' },
          { tool_name: 'Bash' },
          'nope',
          null,
          { tool_name: 'Bash', tool_use_id: 'toolu_3' },
        ],
      }),
    );
    const requests = events.filter((e) => e.kind === 'permission_request');
    expect(requests).toHaveLength(1);
    expect(requests[0]).toMatchObject({ toolUseId: 'toolu_3', toolName: 'Bash', input: null });
  });

  it('emits error from result with error message', () => {
    const events = parse(JSON.stringify({ type: 'result', subtype: 'error', error: 'rate limit' }));
    const error = events.find((e) => e.kind === 'error');
    expect(error).toMatchObject({ kind: 'error', message: 'rate limit' });
  });

  it('emits unknown_payload for unrecognised payload types', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const raw = { type: 'ping', extra: 42 };
    const events = parse(JSON.stringify(raw));
    expect(events).toHaveLength(1);
    expect(events[0]).toMatchObject({
      kind: 'unknown_payload',
      runId: ctx.runId,
      adapter: 'anthropic',
      payloadType: 'ping',
      raw,
      at,
    });
    expect(warn).toHaveBeenCalledWith('[claude-adapter] unknown stream-json payload type: ping');
    warn.mockRestore();
  });

  it('hands a rate limit event to onProviderLimits and keeps it out of the transcript', () => {
    const onProviderLimits = vi.fn();
    const onUnknown = vi.fn();
    const events = parseStreamJsonLine(RATE_LIMIT_FIXTURES.claudeWeeklyWarning, {
      ...ctx,
      onProviderLimits,
      onUnknown,
    });
    expect(events).toEqual([]);
    expect(onUnknown).not.toHaveBeenCalled();
    expect(onProviderLimits).toHaveBeenCalledWith(
      expect.objectContaining({ providerId: 'anthropic', status: 'warning', observedAt: at }),
    );
  });

  it('calls onUnknown hook for unrecognised payload types', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const onUnknown = vi.fn();
    const raw = { type: 'debug_trace', data: 'x' };
    parseStreamJsonLine(JSON.stringify(raw), { ...ctx, onUnknown });
    expect(onUnknown).toHaveBeenCalledWith('debug_trace', raw);
    expect(warn).toHaveBeenCalledWith(
      '[claude-adapter] unknown stream-json payload type: debug_trace',
    );
    warn.mockRestore();
  });
});

describe('a chat the CLI shortened', () => {
  const boundary = {
    type: 'system',
    subtype: 'compact_boundary',
    session_id: 'claude-session',
    compact_metadata: { trigger: 'auto', pre_tokens: 367_000 },
  };

  it('is a note an older build draws too, marked for the next turn', () => {
    expect(parse(JSON.stringify(boundary))).toEqual([
      expect.objectContaining({
        kind: 'decision_note',
        message: 'The chat got long. The model now works from a shorter memory of it.',
        memory: 'shortened',
      }),
    ]);
  });

  it('says nothing for a helper inside the run', () => {
    const line = JSON.stringify({ ...boundary, parent_tool_use_id: 'tool-1' });
    expect(parse(line)).toEqual([]);
  });

  it('forgets the size the chat had before', () => {
    parse(
      JSON.stringify({
        type: 'assistant',
        message: { id: 'msg-1', content: [], usage: { input_tokens: 367_000, output_tokens: 10 } },
      }),
    );
    parse(JSON.stringify(boundary));
    const [usage] = parse(
      JSON.stringify({
        type: 'result',
        subtype: 'success',
        usage: { input_tokens: 5, output_tokens: 5 },
      }),
    );
    expect(usage?.kind).toBe('usage');
    expect(usage?.kind === 'usage' ? usage.usage.contextTokens : null).toBeUndefined();
  });
});
