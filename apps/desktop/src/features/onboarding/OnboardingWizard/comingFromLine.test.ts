import { afterEach, describe, expect, it, vi } from 'vitest';
import { comingFromLine } from './comingFromLine';

const AGENTS = [
  ['Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)', 'Coming from another Mac?'],
  ['Mozilla/5.0 (X11; Linux x86_64)', 'Coming from another Mac?'],
  ['Mozilla/5.0 (Windows NT 10.0; Win64; x64)', 'Coming from another computer?'],
] as const;

afterEach(() => {
  vi.restoreAllMocks();
});

describe('comingFromLine', () => {
  it.each(AGENTS)('reads right under %s', (userAgent, line) => {
    vi.spyOn(globalThis.navigator, 'userAgent', 'get').mockReturnValue(userAgent);

    expect(comingFromLine()).toBe(line);
  });
});
