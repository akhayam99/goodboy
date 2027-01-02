// @vitest-environment node
import { afterEach, describe, expect, it, vi } from 'vitest';
import { brandId, type ProviderRunId } from '@goodboy/types';
import { TEST_NOW } from '@goodboy/types/testing';
import { READ_ONLY_UNHELD_REASONS } from './READ_ONLY_UNHELD_REASONS';
import { classifyProviderError } from './classifyProviderError';
import { parseJsonLine } from '../gemini/parser';

const BASE_NOW = new Date(2026, 6, 30, 9, 0, 0);

describe('classifyProviderError', () => {
  it.each([
    [
      'ActionRequiredError: Max Mode Required  The model "gpt-5.5-high" requires Max Mode to be enabled.',
      'gpt-5.5-high',
      'enable_max_mode',
    ],
    [
      'ActionRequiredError: Max Mode Required  The model "claude-opus-4-7-thinking-high" requires Max Mode to be enabled.',
      'claude-opus-4-7-thinking-high',
      'enable_max_mode',
    ],
    [
      'model gpt-6.1-sol is not available with this Codex account',
      'gpt-6.1-sol',
      'choose_supported_model',
    ],
    [
      'The model "gpt-6" is not available with this Codex account. Choose a model supported by your account.',
      'gpt-6',
      'choose_supported_model',
    ],
    [
      'The model "opus-5.5" is not available with this Claude account. Choose a model supported by your account.',
      'opus-5.5',
      'choose_supported_model',
    ],
    [
      "There's an issue with the selected model (claude-opus-5-5). It may not exist or you may not have access to it. Run /model to pick a different model.",
      'claude-opus-5-5',
      'choose_supported_model',
    ],
    [
      'Claude Opus is not available with the Claude Pro plan. If you have updated your subscription plan recently, run /logout and /login for the plan to take effect.',
      'Claude Opus',
      'choose_supported_model',
    ],
    [
      'Error: Model "gpt-5-mini" from --model flag is not available.',
      'gpt-5-mini',
      'choose_supported_model',
    ],
    [
      'The model "composer-2.5" is not available for this account',
      'composer-2.5',
      'choose_supported_model',
    ],
  ])('classifies model availability failures', (message, model, action) => {
    expect(classifyProviderError({ message })).toEqual({
      kind: 'model_not_available',
      model,
      action,
    });
  });

  it.each(READ_ONLY_UNHELD_REASONS)('reads the code of a refused Read only run: %s', (reason) => {
    expect(classifyProviderError({ message: `read_only_unheld:${reason}` })).toEqual({
      kind: 'read_only_unheld',
      reason,
    });
  });

  it('never reads the words of a refused Read only run', () => {
    expect(
      classifyProviderError({ message: "Cursor can't hold Read only, so nothing started." }),
    ).toEqual({ kind: 'other' });
    expect(classifyProviderError({ message: 'read_only_unheld:harborline' })).toEqual({
      kind: 'read_only_unheld',
      reason: null,
    });
  });

  it('distinguishes authentication and other failures', () => {
    expect(classifyProviderError({ message: 'request failed with status 401' })).toEqual({
      kind: 'authentication',
    });
    expect(classifyProviderError({ message: 'connection reset by peer' })).toEqual({
      kind: 'other',
    });
  });

  it.each([
    'Error: rate limit exceeded, retry after 60s',
    'request failed with status 429',
    'You have exceeded your quota for this billing period',
  ])('classifies usage failures as a rate limit', (message) => {
    expect(classifyProviderError({ message })).toEqual({ kind: 'rate_limit' });
  });

  describe('account usage limits', () => {
    afterEach(() => {
      vi.useRealTimers();
    });

    it('classifies an account usage limit with the parsed reset time', () => {
      vi.useFakeTimers();
      vi.setSystemTime(BASE_NOW);

      expect(
        classifyProviderError({
          message:
            "You've hit your usage limit. Upgrade to Pro (https://openai.com/chatgpt/pricing) or try again at 3:10 PM.",
        }),
      ).toEqual({
        kind: 'usage_limit',
        resetAtMs: new Date(2026, 6, 30, 15, 10, 0, 0).getTime(),
      });
    });

    it('rolls an already passed reset time to tomorrow', () => {
      vi.useFakeTimers();
      vi.setSystemTime(BASE_NOW);

      expect(
        classifyProviderError({ message: "You've hit your usage limit. Try again at 8:00 AM." }),
      ).toEqual({
        kind: 'usage_limit',
        resetAtMs: new Date(2026, 6, 31, 8, 0, 0, 0).getTime(),
      });
    });

    it('classifies an account usage limit without a reset time', () => {
      expect(classifyProviderError({ message: 'usage limit reached for this account' })).toEqual({
        kind: 'usage_limit',
      });
    });

    it.each([
      [
        "You've hit your session limit · resets 3:45pm",
        new Date(2026, 6, 30, 15, 45, 0, 0).getTime(),
      ],
      [
        "You've hit your weekly limit · resets Mon 12:00am",
        new Date(2026, 7, 3, 0, 0, 0, 0).getTime(),
      ],
    ])('classifies the Claude text %s', (message, resetAtMs) => {
      vi.useFakeTimers();
      vi.setSystemTime(BASE_NOW);

      expect(classifyProviderError({ message })).toEqual({ kind: 'usage_limit', resetAtMs });
    });

    it("classifies Claude's session limit without a reset time", () => {
      expect(classifyProviderError({ message: "You've hit your session limit" })).toEqual({
        kind: 'usage_limit',
      });
    });

    it.each([
      "You've used 85% of your session limit · resets 3:45pm",
      "You've hit your team's shared budget · ask your admin to raise it",
      'Login reached its time limit · Please run /login',
      'The session limit resets 3:45pm',
      'Context limit reached · /compact or /clear to continue',
    ])('leaves %s out of the usage limits', (message) => {
      expect(classifyProviderError({ message }).kind).not.toBe('usage_limit');
    });
  });

  it.each([
    'connect ECONNREFUSED 127.0.0.1:443',
    'getaddrinfo ENOTFOUND api.anthropic.com',
    'request to https://api.example.com failed: ETIMEDOUT',
    'socket hang up',
    'network error while contacting the provider',
    'upstream returned 503 Service Unavailable',
    'the request timed out after 120s',
  ])('classifies transport failures as unreachable', (message) => {
    expect(classifyProviderError({ message })).toEqual({ kind: 'unreachable' });
  });

  it('classifies a model that outranks the installed CLI', () => {
    expect(
      classifyProviderError({
        message:
          'API Error: 400 Claude Code 2.1.259 does not support this model; version 2.1.280 or newer is required.',
      }),
    ).toEqual({
      kind: 'cli_too_old',
      installedVersion: '2.1.259',
      requiredVersion: '2.1.280',
    });
  });

  it('keeps a Max Mode failure out of the transport buckets', () => {
    expect(
      classifyProviderError({
        message: 'Max Mode Required  The model "gpt-5.5-high" requires Max Mode to be enabled.',
      }),
    ).toEqual({
      kind: 'model_not_available',
      model: 'gpt-5.5-high',
      action: 'enable_max_mode',
    });
  });

  it.each([
    'Prompt is too long',
    'API Error: 400 {"type":"error","error":{"type":"invalid_request_error","message":"prompt is too long: 204800 tokens > 200000 maximum"}}',
    'Context limit reached · /compact or /clear to continue',
    'Context window limit reached',
    'Your request exceeded model token limit: 262144',
    "Codex ran out of room in the model's context window. Start a new thread.",
    "This model's maximum context length is 272000 tokens.",
  ])('reads %s as a full context', (message) => {
    expect(classifyProviderError({ message })).toEqual({ kind: 'context_full' });
  });

  describe('text that only looks like a provider failure', () => {
    it.each([
      [
        'a message index equal to a status code',
        'API Error: 400 {"type":"error","error":{"type":"invalid_request_error","message":"messages.401.content.0.image.source.base64: image cannot be empty"}}',
      ],
      [
        'a message index equal to the rate limit code',
        'API Error: 400 {"type":"error","error":{"type":"invalid_request_error","message":"messages.429.content.0.image.source.base64: image cannot be empty"}}',
      ],
      [
        'a message index equal to a gateway code',
        'API Error: 400 {"type":"error","error":{"type":"invalid_request_error","message":"messages.503.content.0.image.source.base64: image cannot be empty"}}',
      ],
      ['a token count in a usage line', '{"usage":{"output_tokens":401,"input_tokens":429}}'],
      ['a count at the start of a line', '503 files checked'],
      ['too many Codex agents', 'agent thread limit reached'],
      [
        'an MCP server that needs a sign-in',
        'MCP client for `github` failed to start: handshaking with MCP server failed: Auth required, when send initialize request',
      ],
      [
        'an MCP server that answers 401 in the Codex log',
        'ERROR rmcp::transport::worker: worker quit with fatal: Transport channel closed, when 401 Unauthorized',
      ],
      [
        'an MCP module path in the Codex log',
        'ERROR codex_mcp_client::connection: worker quit, status 401 Unauthorized',
      ],
      [
        'a tool failure in the Codex log',
        'ERROR codex_core::tools::router: error=exec_command failed for `/bin/zsh -lc curl`: connection refused',
      ],
    ])('leaves %s unclassified', (_name, message) => {
      expect(classifyProviderError({ message })).toEqual({ kind: 'other' });
    });

    it.each([401, 429, 503])(
      'ignores a token count of %i in a Gemini result without an error text',
      (tokens) => {
        const events = parseJsonLine(
          JSON.stringify({
            event: 'result',
            result: { status: 'ERROR', usage: { input_tokens: 9000, output_tokens: tokens } },
          }),
          { runId: brandId<ProviderRunId>({ value: 'run-gemini' }), now: () => TEST_NOW },
        );
        const message = events.flatMap((event) => (event.kind === 'error' ? [event.message] : []));

        expect(message).toHaveLength(1);
        expect(message.map((text) => classifyProviderError({ message: text }).kind)).toEqual([
          'other',
        ]);
      },
    );

    it('ignores the reply of the model in a Gemini result without an error text', () => {
      const events = parseJsonLine(
        JSON.stringify({
          event: 'result',
          result: { status: 'ERROR', response: 'The API now returns 429 on a rate limit.' },
        }),
        { runId: brandId<ProviderRunId>({ value: 'run-gemini' }), now: () => TEST_NOW },
      );
      const message = events.flatMap((event) => (event.kind === 'error' ? [event.message] : []));

      expect(message).toEqual(['ERROR: {"event":"result","result":{"status":"ERROR"}}']);
    });

    it('reads the provider failure under the noise of an MCP server', () => {
      expect(
        classifyProviderError({
          message: [
            'MCP client for `github` failed to start: handshaking with MCP server failed: Auth required, when send initialize request',
            "You've hit your usage limit. Try again later.",
          ].join('\n'),
        }),
      ).toEqual({ kind: 'usage_limit' });
    });
  });

  it.each([
    ['Not logged in · Please run /login', 'authentication'],
    ['Authentication required · Sign in again to continue', 'authentication'],
    ['API Error: 401 Invalid authentication credentials', 'authentication'],
    ['Failed to authenticate. API Error: 401 {"type":"error"}', 'authentication'],
    ['Error: 401 Unauthorized', 'authentication'],
    ['401 unauthorized', 'authentication'],
    ['401 {"type":"error","error":{"type":"authentication_error"}}', 'authentication'],
    ['unexpected status 401 Unauthorized: , url: https://api.openai.com', 'authentication'],
    ['{"name":"APIError","data":{"statusCode":401}}', 'authentication'],
    ['HTTP/1.1 401', 'authentication'],
    ['APIError: 401 the key was refused', 'authentication'],
    ['Request failed (401)', 'authentication'],
    ['401 invalid x-api-key', 'authentication'],
    ['Not logged in. Run claude login.\nauth required', 'authentication'],
    ['Request rejected (429)', 'rate_limit'],
    ['HTTP 429', 'rate_limit'],
    ['request failed: 429', 'rate_limit'],
    ['429 status code (no body)', 'rate_limit'],
    ['Error code: 429 - {}', 'rate_limit'],
    ['exceeded retry limit, last status: 429 Too Many Requests', 'rate_limit'],
    ['429 rate limit reached for this model', 'rate_limit'],
    ['Organization-level RPM limit reached', 'rate_limit'],
    ["You've reached your 5-hour usage limit", 'usage_limit'],
    ['Claude usage limit reached', 'usage_limit'],
    ['5-hour limit reached ∙ resets 3am', 'usage_limit'],
    ['API Error: 503', 'unreachable'],
    ['InternalServerError: 503', 'unreachable'],
    ['the API returned a 503', 'unreachable'],
    ['{"httpStatus":503}', 'unreachable'],
    ['unexpected status 502 Bad Gateway: Unknown error', 'unreachable'],
    ['status code 504', 'unreachable'],
    ['Request timed out', 'unreachable'],
  ] as const)('keeps reading %s as %s', (message, kind) => {
    expect(classifyProviderError({ message }).kind).toBe(kind);
  });
});
