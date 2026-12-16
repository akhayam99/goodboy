import { describe, expect, it } from 'vitest';
import { estimateKeyOf } from './agentWorkTime';

const cursorKey = estimateKeyOf({
  role: 'scout',
  provider: 'cursor',
  model: 'gemini-3.1-pro',
  effort: 'medium',
  size: null,
});

describe('estimate route on a model two providers share', () => {
  it('does not clamp a Cursor effort against the Gemini effort axis', () => {
    expect(cursorKey.effort).not.toBe('low');
    expect(cursorKey.effort).not.toBe('high');
  });
});
