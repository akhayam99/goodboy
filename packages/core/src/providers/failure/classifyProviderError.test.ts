// @vitest-environment node
import { afterEach, describe, expect, it, vi } from 'vitest';
import { classifyProviderError } from './classifyProviderError';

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

  it.each([
    'OpenCode did not confirm Read only, so nothing started. Update OpenCode or pick another provider.',
    "This Antigravity version can't hold Read only, so nothing started. Update it or pick another provider.",
    "This repository's .cursor/cli.json replaces the Read only rules, so nothing started. Pick another provider.",
    "Codex did not list its connectors, so Read only can't hold and nothing started. Pick another provider.",
    'Northwind agent has no read only mode, so nothing started. Pick another provider.',
  ])('knows a provider that cannot hold Read only: %s', (message) => {
    expect(classifyProviderError({ message })).toEqual({ kind: 'read_only_unheld' });
  });

  it('leaves a repository whose config is not trusted alone', () => {
    const message =
      "This repository's agent config is not trusted, and OpenCode would load it, so nothing started. Trust it in Workspace, Rules, or pick another provider.";
    expect(classifyProviderError({ message })).toEqual({ kind: 'other' });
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
});
