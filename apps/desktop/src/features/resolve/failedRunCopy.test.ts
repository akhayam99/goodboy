import { describe, expect, it } from 'vitest';
import { failedVerbOf, tryAgainLabel } from './failedRunCopy';

describe('failedRunCopy', () => {
  it('keeps the push out of the thread: a failed push has no verb of its own', () => {
    expect(failedVerbOf({ action: 'retry' })).toBe('Retry');
    expect(failedVerbOf({ action: 'open_github' })).toBe('Open');
  });

  it('follows the picked model and the hint in the primary label', () => {
    expect(tryAgainLabel({ modelName: null, hasHint: false })).toBe('Retry');
    expect(tryAgainLabel({ modelName: 'Opus 5', hasHint: false })).toBe('Retry on Opus 5');
    expect(tryAgainLabel({ modelName: 'Opus 5', hasHint: true })).toBe('Retry with the hint');
  });
});
