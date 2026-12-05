import { describe, expect, it } from 'vitest';
import { leadEvalStaleVerdictOf } from './leadEvalStaleVerdictOf';

describe('how long a Lead eval recording may stay stale', () => {
  it('gives a recording one patch of grace', () => {
    expect(leadEvalStaleVerdictOf({ key: 'new.plan', since: '0.51.0', current: '0.51.0' })).toBe(
      'ok',
    );
    expect(leadEvalStaleVerdictOf({ key: 'new.plan', since: '0.51.0', current: '0.51.1' })).toBe(
      'ok',
    );
  });

  it('fails a recording stale for more than a patch, or across a minor', () => {
    expect(leadEvalStaleVerdictOf({ key: 'new.plan', since: '0.51.0', current: '0.51.2' })).toBe(
      'expired',
    );
    expect(leadEvalStaleVerdictOf({ key: 'new.plan', since: '0.51.3', current: '0.52.0' })).toBe(
      'expired',
    );
  });

  it('lets the eight recordings waiting for the Lead prompt work stay stale until 0.50.4', () => {
    expect(leadEvalStaleVerdictOf({ key: 'small.run', since: '0.50.0', current: '0.50.3' })).toBe(
      'ok',
    );
    expect(leadEvalStaleVerdictOf({ key: 'small.run', since: '0.50.0', current: '0.50.4' })).toBe(
      'expired',
    );
  });

  it('gives the allowance to no other recording', () => {
    expect(leadEvalStaleVerdictOf({ key: 'extra.plan', since: '0.50.0', current: '0.50.3' })).toBe(
      'expired',
    );
  });
});
