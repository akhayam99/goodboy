// @vitest-environment node
import { describe, expect, it, vi } from 'vitest';
import { findClaims } from './findClaims';

describe('findClaims', () => {
  it('declines when nothing claims the find key', () => {
    expect(findClaims.openTopmost()).toBe(false);
  });

  it('opens the latest claim only, and hands back to the one under it on release', () => {
    const lower = vi.fn();
    const upper = vi.fn();
    const releaseLower = findClaims.claim({ open: lower });
    const releaseUpper = findClaims.claim({ open: upper });

    expect(findClaims.openTopmost()).toBe(true);
    expect(upper).toHaveBeenCalledTimes(1);
    expect(lower).not.toHaveBeenCalled();

    releaseUpper();
    expect(findClaims.openTopmost()).toBe(true);
    expect(lower).toHaveBeenCalledTimes(1);

    releaseLower();
    expect(findClaims.openTopmost()).toBe(false);
  });

  it('ignores a second release of the same claim', () => {
    const open = vi.fn();
    const release = findClaims.claim({ open });
    const other = findClaims.claim({ open: vi.fn() });

    release();
    release();
    other();

    expect(findClaims.openTopmost()).toBe(false);
  });
});
