import { describe, expect, it } from 'vitest';
import {
  FAILURE_HOLD_MS,
  providerAvailabilityOf,
  RATE_LIMITED_HOLD_MS,
} from './providerAvailabilityOf';

const NOW = 1_000_000;

const BASE = {
  standing: 'connected',
  isBreakerOpen: false,
  isAtLimit: false,
  lastRateLimitAtMs: null,
  failure: null,
  nowMs: NOW,
} as const;

describe('providerAvailabilityOf', () => {
  it('reads a connected provider with nothing against it as available', () => {
    expect(providerAvailabilityOf(BASE)).toBe('available');
  });

  it('reads a signed out standing or an open breaker as signed-out', () => {
    expect(providerAvailabilityOf({ ...BASE, standing: 'signed_out' })).toBe('signed-out');
    expect(providerAvailabilityOf({ ...BASE, isBreakerOpen: true })).toBe('signed-out');
  });

  it('reads a window that is out as quota', () => {
    expect(providerAvailabilityOf({ ...BASE, isAtLimit: true })).toBe('quota');
  });

  it('reads a fresh rate limit as rate-limited and lets it lapse', () => {
    expect(providerAvailabilityOf({ ...BASE, lastRateLimitAtMs: NOW - 1_000 })).toBe(
      'rate-limited',
    );
    expect(
      providerAvailabilityOf({ ...BASE, lastRateLimitAtMs: NOW - RATE_LIMITED_HOLD_MS - 1 }),
    ).toBe('available');
  });

  it('reads a provider that cannot be checked as down', () => {
    expect(providerAvailabilityOf({ ...BASE, standing: 'cannot_check' })).toBe('down');
  });

  it('reads a provider never checked as unknown', () => {
    expect(providerAvailabilityOf({ ...BASE, standing: 'unknown' })).toBe('unknown');
    expect(providerAvailabilityOf({ ...BASE, standing: 'missing' })).toBe('unknown');
  });

  it('holds a failure from a run over a good check, then lets the check decide', () => {
    const failure = { failure: 'unreachable', at: NOW - 1_000 } as const;
    expect(providerAvailabilityOf({ ...BASE, failure })).toBe('down');
    expect(
      providerAvailabilityOf({ ...BASE, failure: { ...failure, at: NOW - FAILURE_HOLD_MS + 1 } }),
    ).toBe('down');
    expect(
      providerAvailabilityOf({ ...BASE, failure: { ...failure, at: NOW - FAILURE_HOLD_MS - 1 } }),
    ).toBe('available');
  });

  it('holds a sign-in failure until the provider signs in again', () => {
    const failure = { failure: 'authentication', at: NOW - FAILURE_HOLD_MS * 50 } as const;
    expect(providerAvailabilityOf({ ...BASE, failure })).toBe('signed-out');
    expect(providerAvailabilityOf({ ...BASE, failure: null })).toBe('available');
  });

  it('names each failure class by its state', () => {
    const at = NOW - 1;
    expect(providerAvailabilityOf({ ...BASE, failure: { failure: 'usage_limit', at } })).toBe(
      'quota',
    );
    expect(providerAvailabilityOf({ ...BASE, failure: { failure: 'rate_limit', at } })).toBe(
      'rate-limited',
    );
    expect(providerAvailabilityOf({ ...BASE, failure: { failure: 'unreachable', at } })).toBe(
      'down',
    );
  });
});
