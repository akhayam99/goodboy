import { describe, expect, it } from 'vitest';
import { canonicalizeMarkers } from './canonicalizeMarkers';

describe('canonicalizing wrapped attributes', () => {
  it('keeps a word break inside a prose attribute', () => {
    const text = '<<handoff kind="planner" reason="Plan\ncomplete">>';
    expect(canonicalizeMarkers({ text })).toBe('<<handoff kind="planner" reason="Plan complete">>');
  });

  it('still joins a wrapped identifier', () => {
    const text = '<<step-done id="agent-\n12">>';
    expect(canonicalizeMarkers({ text })).toBe('<<step-done id="agent-12">>');
  });
});
