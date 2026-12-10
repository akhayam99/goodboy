import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { IsoDateTime, ProviderRunId, TurnEvent } from '@goodboy/types';
import { parseCursorStreamLine, type ParseContext } from './parser';
import { resetTextBoundary } from '../shared/text-boundary';

const at = '2026-05-07T00:00:00.000Z' as IsoDateTime;
const ctx: ParseContext = {
  runId: 'run_1' as ProviderRunId,
  now: () => at,
};

function parse(line: string, overrides?: Partial<ParseContext>) {
  return parseCursorStreamLine(line, { ...ctx, ...overrides });
}

describe('parseCursorStreamLine', () => {
  it('returns [] for empty / blank lines', () => {
    expect(parse('')).toEqual([]);
    expect(parse('   ')).toEqual([]);
  });

  it('returns [] for malformed json', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    expect(parse('{not json')).toEqual([]);
    expect(warn).toHaveBeenCalledWith(
      '[cursor-adapter] dropped a stream-json line that is not json',
    );
    warn.mockRestore();
  });

  it('ignores system events', () => {
    expect(parse(JSON.stringify({ type: 'system', subtype: 'init' }))).toEqual([]);
  });

  it('emits assistant_text for text content blocks', () => {
    const events = parse(
      JSON.stringify({
        type: 'assistant',
        message: { content: [{ type: 'text', text: 'hello' }] },
      }),
    );
    expect(events).toEqual([{ kind: 'assistant_text', runId: ctx.runId, delta: 'hello', at }]);
  });

  describe('routing notice', () => {
    const chunk = (text: string) => {
      resetTextBoundary({ runId: ctx.runId });
      return parse(
        JSON.stringify({ type: 'assistant', message: { content: [{ type: 'text', text }] } }),
      );
    };
    const flush = () =>
      parse(JSON.stringify({ type: 'result', subtype: 'success', usage: { input_tokens: 1 } }));
    const reply = (events: ReadonlyArray<TurnEvent>) =>
      events.filter((event) => event.kind === 'assistant_text' || event.kind === 'decision_note');

    beforeEach(() => {
      flush();
      resetTextBoundary({ runId: ctx.runId });
    });

    it('emits the notice as its own note, never inside the reply text', () => {
      const events = [
        ...chunk('Done with ledger-core.> Auto routed to Claude Haiku 5.5'),
        ...flush(),
      ];
      expect(reply(events)).toEqual([
        { kind: 'assistant_text', runId: ctx.runId, delta: 'Done with ledger-core.', at },
        { kind: 'decision_note', runId: ctx.runId, message: 'Auto routed to Claude Haiku 5.5', at },
      ]);
    });

    it('keeps the text after the notice on its own', () => {
      const events = [...chunk('> Auto routed to Claude Haiku 5.5\nHere is the plan.'), ...flush()];
      expect(reply(events)).toEqual([
        { kind: 'decision_note', runId: ctx.runId, message: 'Auto routed to Claude Haiku 5.5', at },
        { kind: 'assistant_text', runId: ctx.runId, delta: 'Here is the plan.', at },
      ]);
    });

    it('rebuilds a notice split across two chunks', () => {
      const events = [
        ...chunk('Done.\n> Auto rou'),
        ...chunk('ted to Claude Haiku 5.5\nNext step.'),
        ...flush(),
      ];
      expect(reply(events)).toEqual([
        { kind: 'assistant_text', runId: ctx.runId, delta: 'Done.\n', at },
        { kind: 'decision_note', runId: ctx.runId, message: 'Auto routed to Claude Haiku 5.5', at },
        { kind: 'assistant_text', runId: ctx.runId, delta: 'Next step.', at },
      ]);
    });

    it('waits for the end of the model name when the name is split', () => {
      const events = [
        ...chunk('> Auto routed to Claude Ha'),
        ...chunk('iku 5.5\nNext step.'),
        ...flush(),
      ];
      expect(reply(events)).toContainEqual({
        kind: 'decision_note',
        runId: ctx.runId,
        message: 'Auto routed to Claude Haiku 5.5',
        at,
      });
    });

    it('keeps the paragraph break around the notice', () => {
      const events = [...chunk('Done.\n> Auto routed to Claude Haiku 5.5\nNext step.'), ...flush()];
      const text = reply(events).flatMap((event) =>
        event.kind === 'assistant_text' ? [event.delta] : [],
      );
      expect(text.join('')).toBe('Done.\nNext step.');
    });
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

  it('emits a first-turn snapshot with cache creation tokens', () => {
    const events = parse(
      JSON.stringify({
        type: 'result',
        subtype: 'success',
        usage: {
          input_tokens: 10,
          output_tokens: 5,
          cache_creation_input_tokens: 180_000,
        },
      }),
    );
    expect(events).toHaveLength(2);
    expect(events[0]).toMatchObject({
      kind: 'usage',
      usage: {
        inputTokens: 10,
        outputTokens: 5,
        cachedInputTokens: 0,
        cacheCreationInputTokens: 180_000,
      },
    });
    expect(events[1]).toMatchObject({ kind: 'done' });
  });

  it('uses the last assistant API call for context tokens', () => {
    const turnContext: ParseContext = {
      runId: 'run_cursor_context' as ProviderRunId,
      now: () => at,
    };
    parseCursorStreamLine(
      JSON.stringify({
        type: 'assistant',
        message: {
          content: [],
          usage: {
            input_tokens: 10,
            output_tokens: 5,
            cache_read_input_tokens: 20,
            cache_creation_input_tokens: 30,
          },
        },
      }),
      turnContext,
    );
    parseCursorStreamLine(
      JSON.stringify({
        type: 'assistant',
        message: {
          content: [],
          usage: {
            input_tokens: 40,
            output_tokens: 8,
            cache_read_input_tokens: 50,
            cache_creation_input_tokens: 60,
          },
        },
      }),
      turnContext,
    );
    const events = parseCursorStreamLine(
      JSON.stringify({
        type: 'result',
        subtype: 'success',
        usage: { input_tokens: 1_000, output_tokens: 500 },
      }),
      turnContext,
    );

    expect(events[0]).toMatchObject({
      kind: 'usage',
      usage: { contextTokens: 158 },
    });
  });

  it('reads the context of a single request turn from the result usage', () => {
    const turnContext: ParseContext = {
      runId: 'run_cursor_single' as ProviderRunId,
      now: () => at,
    };
    parseCursorStreamLine(
      JSON.stringify({ type: 'assistant', message: { content: [{ type: 'text', text: 'ok' }] } }),
      turnContext,
    );
    const events = parseCursorStreamLine(
      JSON.stringify({
        type: 'result',
        subtype: 'success',
        usage: { inputTokens: 9889, outputTokens: 26, cacheReadTokens: 3840, cacheWriteTokens: 12 },
      }),
      turnContext,
    );

    expect(events[0]).toMatchObject({
      kind: 'usage',
      usage: { cachedInputTokens: 3840, cacheCreationInputTokens: 12, contextTokens: 13767 },
    });
  });

  it('reports no context when the turn summed several requests', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const turnContext: ParseContext = { runId: 'run_cursor_multi' as ProviderRunId, now: () => at };
    parseCursorStreamLine(JSON.stringify({ type: 'tool_call', subtype: 'started' }), turnContext);
    parseCursorStreamLine(JSON.stringify({ type: 'tool_call', subtype: 'completed' }), turnContext);
    const events = parseCursorStreamLine(
      JSON.stringify({
        type: 'result',
        subtype: 'success',
        usage: {
          inputTokens: 21134,
          outputTokens: 211,
          cacheReadTokens: 20480,
          cacheWriteTokens: 0,
        },
      }),
      turnContext,
    );

    expect(events[0]).toMatchObject({ kind: 'usage', usage: { inputTokens: 21134 } });
    expect(events[0]?.kind === 'usage' && events[0].usage.contextTokens).toBeFalsy();
    expect(warn).toHaveBeenCalledWith(
      '[cursor-adapter] unknown stream-json payload type: tool_call',
    );
    warn.mockRestore();
  });

  it('emits unknown_payload for unrecognised payload types', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const raw = { type: 'cursor_internal', seq: 7 };
    const events = parse(JSON.stringify(raw));
    expect(events).toHaveLength(1);
    expect(events[0]).toMatchObject({
      kind: 'unknown_payload',
      runId: ctx.runId,
      adapter: 'cursor',
      payloadType: 'cursor_internal',
      raw,
      at,
    });
    expect(warn).toHaveBeenCalledWith(
      '[cursor-adapter] unknown stream-json payload type: cursor_internal',
    );
    warn.mockRestore();
  });

  it('calls onUnknown hook for unrecognised payload types', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const onUnknown = vi.fn();
    const raw = { type: 'unknown_event', x: 1 };
    parse(JSON.stringify(raw), { onUnknown });
    expect(onUnknown).toHaveBeenCalledWith('unknown_event', raw);
    expect(warn).toHaveBeenCalledWith(
      '[cursor-adapter] unknown stream-json payload type: unknown_event',
    );
    warn.mockRestore();
  });

  it('does not call onUnknown for known types', () => {
    const onUnknown = vi.fn();
    parse(JSON.stringify({ type: 'system', subtype: 'init' }), { onUnknown });
    parse(JSON.stringify({ type: 'assistant', message: { content: [] } }), { onUnknown });
    expect(onUnknown).not.toHaveBeenCalled();
  });
});

describe('parseCursorStreamLine mcp failures', () => {
  const notes = (events: ReadonlyArray<TurnEvent>) =>
    events.flatMap((event) => (event.kind === 'decision_note' ? [event.message] : []));

  beforeEach(() => {
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
  });

  it('names the login command for a server that needs sign-in', () => {
    const line = JSON.stringify({
      type: 'tool_call',
      subtype: 'completed',
      result: 'figma: needs authentication, no tools exposed',
    });
    expect(notes(parse(line))).toEqual([
      'figma needs sign-in. Run: cd <repo> && cursor-agent mcp login figma',
    ]);
  });

  it('says a plugin server cannot be reached by mcp login', () => {
    const line = JSON.stringify({
      type: 'tool_call',
      result: 'plugin-linear-linear: needs authentication',
    });
    const [note] = notes(parse(line));
    expect(note).toContain('cannot reach it');
    expect(note).toContain('cursor-agent mcp login linear');
  });

  it('reports a denied tool apart from a sign-in problem', () => {
    const line = JSON.stringify({
      type: 'tool_call',
      subtype: 'completed',
      tool_call: {
        mcpToolCall: {
          args: { providerIdentifier: 'figma', toolName: 'get_screenshot' },
          result: { rejected: 'rejected by approval' },
        },
      },
    });
    expect(notes(parse(line))).toEqual([
      'get_screenshot on figma was not allowed for this role; Goodboy allows only read tools here.',
    ]);
  });

  it('reads the cursor refusal line and never says a user rejected it', () => {
    const line = JSON.stringify({
      type: 'tool_call',
      result: 'Tool rejected: User rejected MCP: plugin-figma-figma-create_session',
    });
    const [note] = notes(parse(line));
    expect(note).toBe(
      'create_session on plugin-figma-figma was not allowed for this role; Goodboy allows only read tools here.',
    );
    expect(note).not.toMatch(/user rejected/i);
  });

  it('stays quiet when the model only talks about authentication', () => {
    const line = JSON.stringify({
      type: 'assistant',
      message: { content: [{ type: 'text', text: 'figma: needs authentication' }] },
    });
    expect(notes(parse(line))).toEqual([]);
  });

  it('reads the refusal of an mcp tool call from its result and its server and tool names only', () => {
    const line = JSON.stringify({
      type: 'tool_call',
      subtype: 'completed',
      tool_call: {
        mcpToolCall: {
          args: { providerIdentifier: 'figma', toolName: 'get_screenshot', note: 'x' },
          result: 'figma: needs authentication',
        },
      },
    });
    expect(notes(parse(line))).toEqual([
      'figma needs sign-in. Run: cd <repo> && cursor-agent mcp login figma',
    ]);
  });

  it.each([
    [
      'a successful result',
      {
        type: 'result',
        subtype: 'success',
        is_error: false,
        result: 'figma: needs authentication',
      },
    ],
    [
      'a streamed text event',
      { type: 'stream_event', event: { delta: { text: 'figma: needs authentication' } } },
    ],
    [
      'the user prompt',
      {
        type: 'user',
        message: { content: [{ type: 'text', text: 'figma: needs authentication' }] },
      },
    ],
    [
      'a tool that is not an mcp call',
      {
        type: 'tool_call',
        subtype: 'completed',
        tool_call: { readToolCall: { result: 'figma: needs authentication' } },
      },
    ],
    [
      'the arguments the model wrote for an mcp call',
      {
        type: 'tool_call',
        subtype: 'started',
        tool_call: { mcpToolCall: { args: { text: 'figma: needs authentication' } } },
      },
    ],
  ])('stays quiet for %s that only quotes the phrase', (_label, payload) => {
    expect(notes(parse(JSON.stringify(payload)))).toEqual([]);
  });

  it('still reads a failed result the cli itself wrote', () => {
    const line = JSON.stringify({
      type: 'result',
      subtype: 'error',
      is_error: true,
      result: 'figma: needs authentication',
    });
    expect(notes(parse(line))).toEqual([
      'figma needs sign-in. Run: cd <repo> && cursor-agent mcp login figma',
    ]);
  });

  it('notes the same failure once per run', () => {
    const shared = { ...ctx };
    const line = JSON.stringify({ type: 'tool_call', result: 'figma: needs authentication' });
    expect(notes(parseCursorStreamLine(line, shared))).toHaveLength(1);
    expect(notes(parseCursorStreamLine(line, shared))).toEqual([]);
  });
});
