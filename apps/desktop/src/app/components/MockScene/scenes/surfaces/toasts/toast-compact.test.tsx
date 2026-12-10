import { describe, expect, it } from 'vitest';
import { TOAST_COMPACT_SCENES } from './toast-compact';

describe('toast compact scenes', () => {
  it('names seven states in light and dark', () => {
    expect(Object.keys(TOAST_COMPACT_SCENES)).toHaveLength(14);
    expect(Object.keys(TOAST_COMPACT_SCENES)).toContain('toast-compact-browser-dark');
  });
});
