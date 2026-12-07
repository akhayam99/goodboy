// @vitest-environment node
import { afterEach, describe, expect, it, vi } from 'vitest';
import { installCommandOf } from './installCommandOf';

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('the gh install hint', () => {
  it.each([
    ['macOS', 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)', 'brew install gh'],
    ['Windows', 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)', 'winget install --id GitHub.cli'],
    ['Linux', 'Mozilla/5.0 (X11; Linux x86_64)', null],
  ])('on %s', (_name, userAgent, expected) => {
    vi.stubGlobal('navigator', { userAgent });

    expect(installCommandOf()).toBe(expected);
  });
});
