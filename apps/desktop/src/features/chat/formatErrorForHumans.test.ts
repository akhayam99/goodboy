// @vitest-environment node
import {
  CODEX_LIMIT_DATED_MESSAGE,
  CODEX_LIMIT_MESSAGE,
  CONNECTOR_NOISE,
} from '@goodboy/core/provider-run-ends';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { formatErrorForHumans } from './formatErrorForHumans';

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date(2026, 11, 25, 14, 27));
});

afterEach(() => {
  vi.useRealTimers();
});

describe('formatErrorForHumans', () => {
  it('states the cause with the provider brand and keeps the raw text as detail', () => {
    expect(
      formatErrorForHumans({ message: 'Error: 429 Too Many Requests', providerId: 'anthropic' }),
    ).toEqual({
      body: 'Claude is limiting requests right now. Wait a moment, then retry.',
      detail: 'Error: 429 Too Many Requests',
    });
  });

  it('says when a limit resets, today by the clock and later with the day', () => {
    expect(formatErrorForHumans({ message: CODEX_LIMIT_MESSAGE, providerId: 'codex' }).body).toBe(
      'Codex is at its limit until 16:00.',
    );
    expect(
      formatErrorForHumans({ message: CODEX_LIMIT_DATED_MESSAGE, providerId: 'codex' }).body,
    ).toBe('Codex is at its limit until Mon 14:48.');
  });

  it('never takes the log line of a connector for the reason', () => {
    expect(
      formatErrorForHumans({
        message: `${CODEX_LIMIT_MESSAGE}\n${CONNECTOR_NOISE}`,
        providerId: 'codex',
      }).body,
    ).toBe('Codex is at its limit until 16:00.');
    const noise = formatErrorForHumans({ message: CONNECTOR_NOISE, providerId: 'codex' });
    expect(noise.body).toBe('Codex stopped without a reason.');
    expect(noise.detail).toContain('rmcp::transport');
  });

  it('names the CLI versions for an outdated CLI', () => {
    const message =
      'Error: 2.1.240 does not support this model; version 2.1.251 or newer is required';
    expect(formatErrorForHumans({ message, providerId: 'anthropic' })).toEqual({
      body: 'This model needs Claude CLI 2.1.251 or newer. You have 2.1.240.',
      detail: message,
    });
  });

  it('asks for an update when the CLI names no version', () => {
    expect(
      formatErrorForHumans({
        message: "The 'gpt-9' model requires a newer version of Codex. Please upgrade.",
        providerId: 'codex',
      }).body,
    ).toBe('This model needs a newer Codex CLI. Update it in Providers.');
  });

  it('says the provider when it is not known', () => {
    expect(formatErrorForHumans({ message: 'connect ECONNREFUSED 127.0.0.1:443' }).body).toBe(
      "The provider couldn't be reached. Check your connection, then retry.",
    );
  });

  it('keeps a short plain message as the body', () => {
    expect(formatErrorForHumans({ message: 'session not found: session-1' })).toEqual({
      body: 'session not found: session-1',
      detail: null,
    });
  });

  it('puts raw provider output behind the detail only', () => {
    const message = 'anthropic: io error: No such file or directory (os error 2)';
    expect(formatErrorForHumans({ message })).toEqual({ body: null, detail: message });
  });

  it('redacts the raw text', () => {
    const { detail } = formatErrorForHumans({
      message: '401 Unauthorized\nauthorization: Bearer harborline-made-up-token',
      providerId: 'codex',
    });

    expect(detail).not.toContain('harborline-made-up-token');
  });
});
