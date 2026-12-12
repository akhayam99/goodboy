import { describe, expect, it } from 'vitest';
import { extractAuxOutput } from './aux-output';

describe('extractAuxOutput, anthropic envelope', () => {
  it('reads result text and usage', () => {
    const stdout = JSON.stringify({
      result: '{"upserts":[]}',
      subtype: 'success',
      is_error: false,
      usage: {
        input_tokens: 10,
        output_tokens: 4,
        cache_read_input_tokens: 2,
        cache_creation_input_tokens: 3,
      },
    });

    expect(extractAuxOutput({ providerId: 'anthropic', stdout })).toEqual({
      text: '{"upserts":[]}',
      usage: {
        inputTokens: 10,
        outputTokens: 4,
        cachedInputTokens: 2,
        cacheCreationInputTokens: 3,
      },
      isError: false,
      errorMessage: null,
      envelopeDecoded: true,
    });
  });

  it('reads the one hour part of the cache write', () => {
    const stdout = JSON.stringify({
      result: 'ledger-core',
      subtype: 'success',
      usage: {
        cache_creation_input_tokens: 90,
        cache_creation: { ephemeral_5m_input_tokens: 30, ephemeral_1h_input_tokens: 60 },
      },
    });

    expect(extractAuxOutput({ providerId: 'anthropic', stdout }).usage).toMatchObject({
      cacheCreationInputTokens: 90,
      longCacheWriteInputTokens: 60,
    });
  });

  it('flags an error payload that exits zero', () => {
    const stdout = JSON.stringify({
      result: 'partial',
      subtype: 'error_during_execution',
      is_error: true,
    });
    const out = extractAuxOutput({ providerId: 'anthropic', stdout });

    expect(out.isError).toBe(true);
    expect(out.errorMessage).toBe('error_during_execution');
  });

  it('marks non-json stdout as undecoded and keeps it as text', () => {
    const out = extractAuxOutput({ providerId: 'anthropic', stdout: 'not json at all' });

    expect(out.envelopeDecoded).toBe(false);
    expect(out.text).toBe('not json at all');
  });
});

describe('extractAuxOutput, cursor stream-json', () => {
  it('unwraps the result line instead of returning the raw event stream', () => {
    const stdout = [
      JSON.stringify({ type: 'system', subtype: 'init' }),
      JSON.stringify({
        type: 'assistant',
        message: { content: [{ type: 'text', text: 'ignored draft' }] },
      }),
      JSON.stringify({
        type: 'result',
        subtype: 'success',
        result: 'fix-auth-token-refresh',
        usage: { input_tokens: 7, output_tokens: 3 },
      }),
    ].join('\n');
    const out = extractAuxOutput({ providerId: 'cursor', stdout });

    expect(out.text).toBe('fix-auth-token-refresh');
    expect(out.usage.inputTokens).toBe(7);
    expect(out.envelopeDecoded).toBe(true);
  });

  it('falls back to assistant text blocks when no result line arrives', () => {
    const stdout = JSON.stringify({
      type: 'assistant',
      message: { content: [{ type: 'text', text: 'branch-slug-here' }] },
    });

    expect(extractAuxOutput({ providerId: 'cursor', stdout }).text).toBe('branch-slug-here');
  });

  it('decodes literal newlines in a result event with usage', () => {
    const stdout = `{"type":"system","subtype":"init"}
{"type":"result","subtype":"success","result":"Implemented the parser.

- Preserved multiline output","usage":{"input_tokens":17,"output_tokens":8}}`;
    const out = extractAuxOutput({ providerId: 'cursor', stdout });

    expect(out.text).toBe('Implemented the parser.\n\n- Preserved multiline output');
    expect(out.usage.inputTokens).toBe(17);
    expect(out.usage.outputTokens).toBe(8);
  });

  it('decodes a multiline assistant event when no result event arrives', () => {
    const stdout = `{"type":"assistant","message":{"content":[{"type":"text","text":"Drafted the fix.
- Added coverage"}]}}`;

    expect(extractAuxOutput({ providerId: 'cursor', stdout }).text).toBe(
      'Drafted the fix.\n- Added coverage',
    );
  });

  it('reports an error result event', () => {
    const stdout =
      '{"type":"result","subtype":"error_during_execution","is_error":true,"error":"model failed"}';
    const out = extractAuxOutput({ providerId: 'cursor', stdout });

    expect(out.isError).toBe(true);
    expect(out.errorMessage).toBe('model failed');
  });

  it('reports the result text of a failed result event that has no error field', () => {
    const stdout =
      '{"type":"result","subtype":"error","is_error":true,"result":"You have hit your usage limit"}';
    const out = extractAuxOutput({ providerId: 'cursor', stdout });

    expect(out.isError).toBe(true);
    expect(out.errorMessage).toBe('You have hit your usage limit');
  });

  it('reads the result text of a failed claude envelope whose subtype says success', () => {
    const stdout =
      '{"type":"result","subtype":"success","is_error":true,"result":"Prompt is too long"}';
    const out = extractAuxOutput({ providerId: 'anthropic', stdout });

    expect(out.isError).toBe(true);
    expect(out.errorMessage).toBe('Prompt is too long');
  });

  it('never names success as the error of a failed claude envelope without text', () => {
    const stdout = '{"type":"result","subtype":"success","is_error":true,"result":""}';
    const out = extractAuxOutput({ providerId: 'anthropic', stdout });

    expect(out.isError).toBe(true);
    expect(out.errorMessage).toBe('provider reported an error');
  });

  it('passes plain stdout through untouched', () => {
    const out = extractAuxOutput({ providerId: 'cursor', stdout: 'Implemented auth flow.' });

    expect(out.text).toBe('Implemented auth flow.');
    expect(out.envelopeDecoded).toBe(true);
  });

  it('passes a bare JSON answer through when no stream events are present', () => {
    const stdout = '{"upserts":[{"key":"goal","value":"ship it"}]}';

    expect(extractAuxOutput({ providerId: 'cursor', stdout }).text).toBe(stdout);
  });
});

describe('extractAuxOutput, codex json stream', () => {
  it('takes the last agent message and the turn usage', () => {
    const stdout = [
      JSON.stringify({ type: 'thread.started', thread_id: 't1' }),
      JSON.stringify({
        type: 'item.completed',
        item: { id: 'i1', type: 'command_execution', command: 'ls' },
      }),
      JSON.stringify({
        type: 'item.completed',
        item: { id: 'i2', type: 'agent_message', text: 'refactor-slot-parser' },
      }),
      JSON.stringify({
        type: 'turn.completed',
        usage: { input_tokens: 5, output_tokens: 2, reasoning_output_tokens: 3 },
      }),
    ].join('\n');
    const out = extractAuxOutput({ providerId: 'codex', stdout });

    expect(out.text).toBe('refactor-slot-parser');
    expect(out.usage.outputTokens).toBe(5);
  });

  it('reports a stream error event', () => {
    const stdout = JSON.stringify({ type: 'error', message: 'model unavailable' });
    const out = extractAuxOutput({ providerId: 'codex', stdout });

    expect(out.isError).toBe(true);
    expect(out.errorMessage).toBe('model unavailable');
  });
});

describe('extractAuxOutput, gemini', () => {
  it('treats stdout as the answer', () => {
    const out = extractAuxOutput({ providerId: 'gemini', stdout: '  add-session-filters \n' });

    expect(out.text).toBe('add-session-filters');
    expect(out.envelopeDecoded).toBe(true);
  });
});

describe('extractAuxOutput, opencode json stream', () => {
  it('uses cumulative text parts and token usage', () => {
    const stdout = [
      JSON.stringify({
        type: 'text',
        part: { id: 'part_1', type: 'text', text: 'branch' },
      }),
      JSON.stringify({
        type: 'text',
        part: { id: 'part_1', type: 'text', text: 'branch-name' },
      }),
      JSON.stringify({
        type: 'step_finish',
        part: {
          type: 'step-finish',
          tokens: { input: 5, output: 2, reasoning: 3, cache: { read: 1, write: 1 } },
        },
      }),
    ].join('\n');
    const out = extractAuxOutput({ providerId: 'opencode', stdout });
    expect(out.text).toBe('branch-name');
    expect(out.usage).toEqual({
      inputTokens: 5,
      outputTokens: 5,
      cachedInputTokens: 1,
      cacheCreationInputTokens: 1,
    });
  });

  it('decodes nested errors for openrouter', () => {
    const stdout = JSON.stringify({
      type: 'error',
      error: { name: 'APIError', data: { message: 'Invalid key' } },
    });
    const out = extractAuxOutput({ providerId: 'openrouter', stdout });
    expect(out.isError).toBe(true);
    expect(out.errorMessage).toBe('Invalid key');
  });
});

describe('extractAuxOutput, copilot json stream', () => {
  it('keeps the last reply with content and reads the token breakdown', () => {
    const stdout = [
      JSON.stringify({ type: 'assistant.message_delta', data: { deltaContent: 'bran' } }),
      JSON.stringify({
        type: 'assistant.message',
        data: { messageId: 'm1', content: '', toolRequests: [{ name: 'view' }] },
      }),
      JSON.stringify({
        type: 'assistant.message',
        data: { messageId: 'm2', content: 'branch-name\n', toolRequests: [] },
      }),
      JSON.stringify({
        type: 'session.usage_checkpoint',
        data: {
          accountingSnapshot: {
            tokenDetails: {
              input: { tokenCount: 8 },
              cache_read: { tokenCount: 70 },
              cache_write: { tokenCount: 7 },
              output: { tokenCount: 3 },
            },
          },
        },
      }),
      JSON.stringify({ type: 'result', exitCode: 0 }),
    ].join('\n');
    const out = extractAuxOutput({ providerId: 'copilot', stdout });
    expect(out.text).toBe('branch-name');
    expect(out.envelopeDecoded).toBe(true);
    expect(out.isError).toBe(false);
    expect(out.usage).toEqual({
      inputTokens: 8,
      outputTokens: 3,
      cachedInputTokens: 70,
      cacheCreationInputTokens: 7,
    });
  });

  it('falls back to the plain text of a run that printed no json', () => {
    const out = extractAuxOutput({ providerId: 'copilot', stdout: '  add-session-filters \n' });
    expect(out.text).toBe('add-session-filters');
    expect(out.envelopeDecoded).toBe(true);
  });
});
