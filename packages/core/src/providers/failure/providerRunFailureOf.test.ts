import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { providerFailureOfError } from './providerFailureOfError';
import { providerRunFailureOf } from './providerRunFailureOf';
import { ProviderRunError } from './ProviderRunError';
import {
  CODEX_LIMIT_DATED_MESSAGE,
  CODEX_LIMIT_MESSAGE,
  codexFailedEnd,
  CONNECTOR_NOISE,
  PROVIDER_RUN_ENDS,
} from './testing/providerRunEnds';

const NOW = new Date(2026, 11, 25, 14, 27);

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(NOW);
});

afterEach(() => {
  vi.useRealTimers();
});

describe('providerRunFailureOf', () => {
  it.each(PROVIDER_RUN_ENDS)('$name', ({ end, kind }) => {
    const failure = providerRunFailureOf(end);

    expect(failure?.cause.kind ?? null).toBe(kind);
    expect(failure?.reason ?? '').not.toContain('rmcp');
  });

  it.each(PROVIDER_RUN_ENDS.filter(({ kind }) => kind !== null))(
    'keeps the same kind through an error message: $name',
    ({ end, kind }) => {
      const failure = providerRunFailureOf(end);
      if (failure === null) {
        throw new Error('expected a failure');
      }
      const { message } = new ProviderRunError({ failure });

      expect(
        providerFailureOfError({
          error: new Error(message),
          message,
          providerId: end.providerId,
        }).cause.kind,
      ).toBe(kind);
    },
  );

  it('names the limit, the time it resets and keeps the noise in the raw text only', () => {
    const failure = providerRunFailureOf(codexFailedEnd({ message: CODEX_LIMIT_MESSAGE }));

    expect(failure).toMatchObject({
      providerId: 'codex',
      cause: { kind: 'usage_limit', resetAtMs: new Date(2026, 11, 25, 16, 0).getTime() },
      reason: CODEX_LIMIT_MESSAGE,
    });
    expect(failure?.raw).toContain(CONNECTOR_NOISE);
  });

  it('reads a reset that is days away', () => {
    const failure = providerRunFailureOf(codexFailedEnd({ message: CODEX_LIMIT_DATED_MESSAGE }));

    expect(failure?.cause).toEqual({
      kind: 'usage_limit',
      resetAtMs: new Date(2026, 11, 28, 14, 48).getTime(),
    });
  });

  it('has no reason when a run left only noise', () => {
    const failure = providerRunFailureOf({
      providerId: 'codex',
      exitCode: 1,
      stdout: '',
      stderr: `${CONNECTOR_NOISE}\n(node:12) DeprecationWarning: The punycode module is deprecated.`,
    });

    expect(failure).toMatchObject({ cause: { kind: 'other' }, reason: null });
    expect(failure?.raw).toContain('DeprecationWarning');
  });

  it('takes the event of the provider over what stderr says', () => {
    const failure = providerRunFailureOf({
      ...codexFailedEnd({ message: CODEX_LIMIT_MESSAGE }),
      stderr: 'Not logged in',
    });

    expect(failure?.cause.kind).toBe('usage_limit');
  });

  it('counts a run that was killed without an answer as failed', () => {
    expect(
      providerRunFailureOf({ providerId: 'gemini', exitCode: null, stdout: '', stderr: '' }),
    ).toMatchObject({ cause: { kind: 'other' }, reason: null });
  });

  it('keeps the log out of the message when no reason can be read', () => {
    const failure = {
      providerId: 'codex',
      cause: { kind: 'other' },
      reason: null,
      raw: 'WARN rmcp::transport: connector closed',
    } as const;
    const error = new ProviderRunError({ failure });
    expect(error.message).toBe('The CLI stopped without a reason.');
    expect(error.failure.raw).toBe(failure.raw);
  });
});
