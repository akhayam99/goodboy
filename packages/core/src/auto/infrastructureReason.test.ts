import { describe, expect, it } from 'vitest';
import { infrastructurePhraseOf, isAutoInfrastructureReason } from './infrastructureReason';

describe('app_error', () => {
  it('is an infrastructure reason, so the Lead is not told its agent or brief failed', () => {
    expect(isAutoInfrastructureReason({ reason: 'app_error' })).toBe(true);
    expect(infrastructurePhraseOf({ reason: 'app_error' })).toBe(
      'the app hit an internal error and stopped it, not a fault of its agent or the brief',
    );
  });
});
