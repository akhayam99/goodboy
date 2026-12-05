import { describe, expect, it } from 'vitest';
import { leadEvalStaleVerdictOf } from './leadEvalStaleVerdictOf';

describe('how long a Lead eval recording may stay stale', () => {
  it('gives a recording one patch of grace', () => {
    expect(leadEvalStaleVerdictOf({ since: '0.51.0', current: '0.51.0' })).toBe('ok');
    expect(leadEvalStaleVerdictOf({ since: '0.51.0', current: '0.51.1' })).toBe('ok');
  });

  it('fails a recording stale for more than a patch, or across a minor', () => {
    expect(leadEvalStaleVerdictOf({ since: '0.51.0', current: '0.51.2' })).toBe('expired');
    expect(leadEvalStaleVerdictOf({ since: '0.51.3', current: '0.52.0' })).toBe('expired');
  });
});
