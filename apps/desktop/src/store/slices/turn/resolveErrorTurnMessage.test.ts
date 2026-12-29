// @vitest-environment node
import { describe, expect, it } from 'vitest';
import type { ProviderId } from '@goodboy/types';
import { decodeAuthRequiredMessage, decodeCliTooOldMessage } from '../../../features/chat/turn';
import { resolveErrorTurnMessage } from './resolveErrorTurnMessage';

const ANTHROPIC = 'anthropic' as ProviderId;

describe('resolveErrorTurnMessage', () => {
  it('encodes an OAuth-expired 401 message into an auth_required payload', () => {
    const message =
      'Failed to authenticate. API Error: 401 {"type":"error","error":{"type":"authentication_error","message":"OAuth access token has expired. Re-authenticate to continue."},"request_id":null}';

    const resolved = resolveErrorTurnMessage({ message, providerId: ANTHROPIC, identity: 'jane' });

    expect(decodeAuthRequiredMessage(resolved)).toEqual({
      providerId: ANTHROPIC,
      identity: 'jane',
      detail: message,
    });
  });

  it('leaves a non-auth provider error message verbatim', () => {
    const message = 'connection reset by peer';

    const resolved = resolveErrorTurnMessage({ message, providerId: ANTHROPIC, identity: null });

    expect(resolved).toBe(message);
    expect(decodeAuthRequiredMessage(resolved)).toBeNull();
  });

  it('says what to install when Claude has no shell on Windows', () => {
    const message = 'Claude needs Git for Windows. Install it, then try again.';

    expect(resolveErrorTurnMessage({ message, providerId: ANTHROPIC, identity: null })).toBe(
      message,
    );
  });

  it('leaves our own static app copy (budget exceeded) verbatim', () => {
    const message =
      'All providers have exceeded their limit. Adjust the limits or wait for the next billing period.';

    const resolved = resolveErrorTurnMessage({ message, providerId: ANTHROPIC, identity: null });

    expect(resolved).toBe(message);
  });

  it('turns a Max Mode failure into an actionable model message', () => {
    const message =
      'ActionRequiredError: Max Mode Required  The model "gpt-5.5-high" requires Max Mode to be enabled.';

    const resolved = resolveErrorTurnMessage({ message, providerId: 'cursor', identity: null });

    expect(resolved).toBe(
      'The model "gpt-5.5-high" requires Max Mode. Enable Max Mode or choose another model.',
    );
  });

  it('encodes a CLI refusal with the model, both versions and the raw error', () => {
    const message =
      'API Error: 400 Claude Code 2.1.259 does not support this model; version 2.1.280 or newer is required.';

    const resolved = resolveErrorTurnMessage({
      message,
      providerId: ANTHROPIC,
      identity: null,
      model: 'claude-opus-5-5',
      fallbackModel: 'claude-opus-5',
    });

    expect(decodeCliTooOldMessage(resolved)).toEqual({
      providerId: ANTHROPIC,
      modelKey: 'opus-5.5',
      installedVersion: '2.1.259',
      requiredVersion: '2.1.280',
      fallbackModelKey: 'opus-5',
      detail: message,
    });
  });

  it('tells a Codex user to choose a model supported by their account', () => {
    const message =
      '{"type":"error","status":400,"error":{"type":"invalid_request_error","message":"The \'gpt-5.6\' model is not supported when using Codex with a ChatGPT account."}}';

    const resolved = resolveErrorTurnMessage({ message, providerId: 'codex', identity: null });

    expect(resolved).toBe(
      'The model "gpt-5.6" is not available with this Codex account. Choose a model supported by your account.',
    );
  });

  it('names the provider of the account that refused the model', () => {
    const message =
      "There's an issue with the selected model (claude-opus-5-5). It may not exist or you may not have access to it.";

    const resolved = resolveErrorTurnMessage({ message, providerId: ANTHROPIC, identity: null });

    expect(resolved).toBe(
      'The model "claude-opus-5-5" is not available with this Claude account. Choose a model supported by your account.',
    );
  });
});
